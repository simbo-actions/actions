import { warning } from '@actions/core';
import {
  compareVersions,
  formatTag,
  parseVersion,
  ReleaseTagError,
  type ParsedVersion,
  type TagTemplate,
} from '@simbo/release-tag';

import { readBaseVersion } from './read-base-version.js';
import { BASE_READ_CONCURRENCY } from './version-bumps-constants.js';
import type { BaseVersion, FoundPackage, VersionBump, VersionBumps } from './version-bumps.types.js';

/**
 * Options for finding the version bumps.
 */
export interface FindBumpsOptions {
  /**
   * The commit to compare with.
   */
  sha: string;

  /**
   * The parsed tag template.
   */
  template: TagTemplate;

  /**
   * Whether private packages count.
   */
  includePrivate: boolean;

  /**
   * Whether bumps to a prerelease version are accepted.
   */
  allowPrerelease: boolean;
}

/**
 * Compares the version of every package with its version at a commit, and
 * builds the tags of the bumped packages.
 *
 * A package without a manifest or a valid version at the commit is new and
 * counts as bumped. Build metadata does not count, as SemVer gives versions
 * that differ only in it the same precedence. Private packages that do not
 * count are only listed if their version went up; they are not checked.
 *
 * @param packages - The packages, sorted by path.
 * @param options - The commit, the template, and the filters.
 * @returns The bumps that count and the private packages left out.
 * @throws {Error} if a version is invalid or went down, a prerelease is not allowed, or a tag cannot be built or is not unique.
 */
export async function findBumps(packages: FoundPackage[], options: FindBumpsOptions): Promise<VersionBumps> {
  const bumps: VersionBump[] = [];
  const excludedPrivate: string[] = [];

  const parsed = packages.map(pkg => ({ pkg, current: parseCurrentVersion(pkg) }));

  const entries = await readBaseVersions(parsed, options.sha);
  for (const { pkg, current, base } of entries) {
    const order = base.version === undefined ? 1 : compareVersions(current.version, base.version);
    if (order === 0) continue;
    if (pkg.private && !options.includePrivate) {
      if (order > 0) excludedPrivate.push(pkg.name);
      continue;
    }
    bumps.push(toBump(pkg, current, base, options));
  }

  assertUniqueTags(bumps, options.template);
  return { bumps, excludedPrivate };
}

/**
 * Checks a package whose version differs from the base, and builds its bump.
 *
 * @param pkg - The package.
 * @param current - The parsed version in the working tree.
 * @param base - The version at the base.
 * @param options - The commit, the template, and the filters.
 * @returns The bump.
 * @throws {Error} if the version went down, a prerelease is not allowed, or the tag cannot be built.
 */
function toBump(pkg: FoundPackage, current: ParsedVersion, base: BaseVersion, options: FindBumpsOptions): VersionBump {
  const previousVersion = base.version;
  if (previousVersion === undefined) {
    if (base.exists) {
      warning(`${pkg.name} in ${pkg.path} has no valid version at ${options.sha}; it counts as new.`, {
        title: 'No Previous Version',
      });
    }
  } else if (compareVersions(current.version, previousVersion) < 0) {
    throw new Error(
      `${pkg.name} in ${pkg.path} went from ${previousVersion} down to ${current.version}. Release tools do not lower versions; check the bump.`,
    );
  }
  if (!options.allowPrerelease && current.isPrerelease) {
    throw new Error(
      `${pkg.name} was bumped to the prerelease ${current.version}. Set "allow-prerelease: true" to release prereleases.`,
    );
  }

  return {
    name: pkg.name,
    path: pkg.path,
    dir: pkg.dir ?? '',
    // eslint-disable-next-line unicorn/no-null -- JSON output: a new package has no previous version
    previousVersion: previousVersion ?? null,
    version: current.version,
    prerelease: current.isPrerelease,
    private: pkg.private,
    tag: buildTag(pkg, current.version, options.template),
  };
}

/**
 * Reads the versions of the packages at a commit, a few packages at a time.
 *
 * @param entries - The packages with their parsed versions.
 * @param sha - The commit to read from.
 * @returns The entries with their versions at the commit, in the same order.
 */
async function readBaseVersions<T extends { pkg: FoundPackage }>(
  entries: T[],
  sha: string,
): Promise<(T & { base: BaseVersion })[]> {
  const result: (T & { base: BaseVersion })[] = [];
  for (let start = 0; start < entries.length; start += BASE_READ_CONCURRENCY) {
    const batch = entries.slice(start, start + BASE_READ_CONCURRENCY);
    result.push(
      ...(await Promise.all(batch.map(async entry => ({ ...entry, base: await readBaseVersion(entry.pkg, sha) })))),
    );
  }
  return result;
}

/**
 * Parses the version of a package in the working tree.
 *
 * @param pkg - The package.
 * @returns The parsed version.
 * @throws {Error} if the version is not a SemVer version.
 */
function parseCurrentVersion(pkg: FoundPackage): ParsedVersion {
  try {
    return parseVersion(pkg.version);
  } catch (error) {
    throw new Error(`${pkg.name} in ${pkg.path} has the version "${pkg.version}", which is not a SemVer version.`, {
      cause: error,
    });
  }
}

/**
 * Builds the tag of a package.
 *
 * @param pkg - The package.
 * @param version - The version in the working tree.
 * @param template - The parsed tag template.
 * @returns The tag.
 * @throws {Error} if a part is missing or invalid for the template, for example `{dir}` for the root package.
 */
function buildTag(pkg: FoundPackage, version: string, template: TagTemplate): string {
  try {
    return formatTag(template, { name: pkg.name, dir: pkg.dir, version });
  } catch (error) {
    if (!(error instanceof ReleaseTagError)) throw error;
    throw new Error(`Cannot build the tag for ${pkg.name} in ${pkg.path} with "${template.format}": ${error.message}`, {
      cause: error,
    });
  }
}

/**
 * Checks that no two bumps get the same tag.
 *
 * @param bumps - The bumps.
 * @param template - The parsed tag template.
 * @throws {Error} if two bumps get the same tag.
 */
function assertUniqueTags(bumps: VersionBump[], template: TagTemplate): void {
  const names = new Map<string, string>();
  for (const { name, tag } of bumps) {
    const other = names.get(tag);
    if (other !== undefined) {
      const hint =
        template.placeholders.size > 1
          ? ''
          : ' Use a template with a package placeholder, for example "{name}/v{version}".';
      throw new Error(`The tag "${tag}" would be created for ${other} and ${name}.${hint}`);
    }
    names.set(tag, name);
  }
}

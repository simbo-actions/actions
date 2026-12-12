import { warning } from '@actions/core';
import {
  compareVersions,
  formatTag,
  parseVersion,
  ReleaseTagError,
  type ParsedVersion,
  type TagTemplate,
} from '@simbo/release-tag';
import pMap from 'p-map';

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
  const isExcluded = (pkg: FoundPackage): boolean => pkg.private && !options.includePrivate;
  const counted = packages.filter(pkg => !isExcluded(pkg)).map(pkg => ({ pkg, current: parseCurrentVersion(pkg) }));
  const excluded = packages.filter(pkg => isExcluded(pkg));

  const entries = await pMap(
    counted,
    async entry => ({ ...entry, base: await readBaseVersion(entry.pkg, options.sha) }),
    {
      concurrency: BASE_READ_CONCURRENCY,
    },
  );
  const bumps: VersionBump[] = [];
  for (const { pkg, current, base } of entries) {
    const order = base.version === undefined ? 1 : compareVersions(current.version, base.version);
    if (order !== 0) bumps.push(toBump(pkg, current, base, order, options));
  }
  assertUniqueTags(bumps, options.template);

  const raised = await pMap(excluded, async pkg => wasRaised(pkg, options.sha), { concurrency: BASE_READ_CONCURRENCY });
  const excludedPrivate = excluded.filter((_, index) => raised[index]).map(({ name }) => name);
  return { bumps, excludedPrivate };
}

/**
 * Checks a package whose version differs from the base, and builds its bump.
 *
 * @param pkg - The package.
 * @param current - The parsed version in the working tree.
 * @param base - The version at the base.
 * @param order - The order of the version against the base: `1` if higher or new, `-1` if lower.
 * @param options - The commit, the template, and the filters.
 * @returns The bump.
 * @throws {Error} if the version went down, a prerelease is not allowed, or the tag cannot be built.
 */
function toBump(
  pkg: FoundPackage,
  current: ParsedVersion,
  base: BaseVersion,
  order: number,
  options: FindBumpsOptions,
): VersionBump {
  const previousVersion = base.version;
  if (previousVersion !== undefined && order < 0) {
    throw new Error(
      `${pkg.name} in ${pkg.path} went from ${previousVersion} down to ${current.version}. Release tools do not lower versions; check the bump.`,
    );
  }
  if (previousVersion === undefined && base.exists) {
    warning(`${pkg.name} in ${pkg.path} has no valid version at ${options.sha}; it counts as new.`, {
      title: 'No Previous Version',
    });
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
    // eslint-disable-next-line unicorn/no-null -- JSON output: a release or a numeric prerelease has no ID
    prereleaseId: current.prereleaseId ?? null,
    private: pkg.private,
    tag: buildTag(pkg, current.version, options.template),
  };
}

/**
 * Checks whether the version of a private package that does not count went
 * up, for the summary. The package is not checked: an invalid version or
 * manifest only means that it is not listed.
 *
 * @param pkg - The package.
 * @param sha - The commit to compare with.
 * @returns Whether the version is new or higher than at the commit.
 */
async function wasRaised(pkg: FoundPackage, sha: string): Promise<boolean> {
  try {
    const { version } = await readBaseVersion(pkg, sha);
    return version === undefined || compareVersions(pkg.version, version) > 0;
  } catch {
    return false;
  }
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

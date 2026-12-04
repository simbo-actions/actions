import { compareVersions, formatTag, parseVersion, ReleaseTagError, type TagTemplate } from '@simbo/release-tag';

import { readBaseVersion } from './read-base-version.js';
import type { FoundPackage, VersionBump, VersionBumps } from './version-bumps.types.js';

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
 * that differ only in it the same precedence.
 *
 * @param packages - The packages, sorted by path.
 * @param options - The commit, the template, and the filters.
 * @returns The bumps that count and the private packages left out.
 * @throws {Error} if a version is invalid or went down, a prerelease is not allowed, or a tag cannot be built or is not unique.
 */
export async function findBumps(packages: FoundPackage[], options: FindBumpsOptions): Promise<VersionBumps> {
  const bumps: VersionBump[] = [];
  const excludedPrivate: string[] = [];

  for (const pkg of packages) {
    const current = parseCurrentVersion(pkg);
    const previousVersion = await readBaseVersion(pkg, options.sha);
    if (previousVersion !== undefined) {
      const order = compareVersions(current.version, previousVersion);
      if (order === 0) continue;
      if (order < 0) {
        throw new Error(
          `${pkg.name} in ${pkg.path} went from ${previousVersion} down to ${current.version}. Release tools do not lower versions; check the bump.`,
        );
      }
    }

    if (pkg.private && !options.includePrivate) {
      excludedPrivate.push(pkg.name);
      continue;
    }
    if (current.isPrerelease && !options.allowPrerelease) {
      throw new Error(
        `${pkg.name} was bumped to the prerelease ${current.version}. Set "allow-prerelease: true" to release prereleases.`,
      );
    }

    bumps.push({
      name: pkg.name,
      path: pkg.path,
      dir: pkg.dir ?? '',
      // eslint-disable-next-line unicorn/no-null -- JSON output: a new package has no previous version
      previousVersion: previousVersion ?? null,
      version: current.version,
      prerelease: current.isPrerelease,
      private: pkg.private,
      tag: buildTag(pkg, current.version, options.template),
    });
  }

  assertUniqueTags(bumps, options.template);
  return { bumps, excludedPrivate };
}

/**
 * Parses the version of a package in the working tree.
 *
 * @param pkg - The package.
 * @returns The parsed version.
 * @throws {Error} if the version is not a SemVer version.
 */
function parseCurrentVersion(pkg: FoundPackage): ReturnType<typeof parseVersion> {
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

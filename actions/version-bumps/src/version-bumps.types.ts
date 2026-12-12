/**
 * Parsed inputs for the version-bumps action.
 */
export interface ParsedActionInputs {
  /**
   * The Git revision to compare with, for example `HEAD` or `HEAD~1`.
   */
  base: string;

  /**
   * The tag template, for example `v{version}` or `{name}/v{version}`.
   */
  tagFormat: string;

  /**
   * A directory inside the repository; the root is found from there.
   */
  workingDirectory: string;

  /**
   * Whether the root package of a monorepo counts.
   */
  includeRoot: boolean;

  /**
   * Whether private packages count.
   */
  includePrivate: boolean;

  /**
   * Whether bumps to a prerelease version are accepted.
   */
  allowPrerelease: boolean;

  /**
   * Whether the action fails if no package is bumped.
   */
  failOnNone: boolean;
}

/**
 * The Git repository that contains the working directory.
 */
export interface Repository {
  /**
   * The working directory, as given.
   */
  workingDirectory: string;

  /**
   * The absolute path of the working directory.
   */
  workingDir: string;

  /**
   * The absolute path of the root of the Git repository, with symbolic links resolved.
   */
  gitRoot: string;
}

/**
 * A package of the repository, as found in the working tree.
 */
export interface FoundPackage {
  /**
   * The package name.
   */
  name: string;

  /**
   * The version in the working tree.
   */
  version: string;

  /**
   * Whether the package is private.
   */
  private: boolean;

  /**
   * The path relative to the root, `.` for the root package.
   */
  path: string;

  /**
   * The folder name, the value of `{dir}`; `undefined` for the root package,
   * whose folder name is only the name of the checkout.
   */
  dir: string | undefined;

  /**
   * The absolute path of the package folder.
   */
  absolutePath: string;
}

/**
 * The packages of a repository.
 */
export interface FoundPackages {
  /**
   * The absolute path of the root: the monorepo root, or the single package.
   */
  root: string;

  /**
   * Whether the root is a monorepo.
   */
  monorepo: boolean;

  /**
   * The packages, sorted by path.
   */
  packages: FoundPackage[];
}

/**
 * The version of a package at the base.
 */
export interface BaseVersion {
  /**
   * Whether the package has a manifest at the base.
   */
  exists: boolean;

  /**
   * The version at the base, or `undefined` if there is no manifest or no valid version.
   */
  version: string | undefined;
}

/**
 * A package whose version differs from the base, as written to the output `packages`.
 */
export interface VersionBump {
  /**
   * The package name.
   */
  name: string;

  /**
   * The path relative to the root, `.` for the root package.
   */
  path: string;

  /**
   * The folder name, the value of `{dir}`; empty for the root package.
   */
  dir: string;

  /**
   * The version at the base, or `null` if the package is new there.
   */
  previousVersion: string | null;

  /**
   * The version in the working tree.
   */
  version: string;

  /**
   * Whether the version is a prerelease.
   */
  prerelease: boolean;

  /**
   * The prerelease ID, the first prerelease identifier if it is not numeric,
   * such as `beta` for `2.0.0-beta.1`; `null` for `1.2.3-0` and for a release.
   */
  prereleaseId: string | null;

  /**
   * Whether the package is private.
   */
  private: boolean;

  /**
   * The tag, built by the tag template.
   */
  tag: string;
}

/**
 * The result of comparing the packages with the base.
 */
export interface VersionBumps {
  /**
   * The bumped packages that count, sorted by path.
   */
  bumps: VersionBump[];

  /**
   * The names of bumped private packages that do not count, because private packages are excluded.
   */
  excludedPrivate: string[];
}

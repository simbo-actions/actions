import type { readPackageJson } from '@simbo/package-json';

/**
 * A `package.json` as read by `@simbo/package-json`.
 */
export type PackageJson = Awaited<ReturnType<typeof readPackageJson>>;

/**
 * The selection of a package by its folder: the folder name, or a path
 * relative to the root.
 */
export interface DirSelector {
  /**
   * Whether the value is the folder name or a path relative to the root.
   */
  kind: 'folder' | 'path';

  /**
   * The folder name, or the normalized path relative to the root.
   */
  value: string;

  /**
   * The input, as given.
   */
  input: string;
}

/**
 * The selectors of a package; every given one must match.
 */
export interface Selectors {
  /**
   * The package name, for example `@scope/name`.
   */
  name: string | undefined;

  /**
   * The package name without scope, for example `name`.
   */
  slug: string | undefined;

  /**
   * The folder of the package.
   */
  dir: DirSelector | undefined;
}

/**
 * Parsed inputs for the workspace-package action.
 */
export interface ParsedActionInputs {
  /**
   * The selectors of the package.
   */
  selectors: Selectors;

  /**
   * The version the package must have, without a leading `v`.
   */
  expectVersion: string | undefined;

  /**
   * A directory inside the repository; the root is found from there.
   */
  workingDirectory: string;

  /**
   * Whether the root package of a monorepo is a candidate.
   */
  includeRoot: boolean;
}

/**
 * A package that can be selected, with its manifest.
 */
export interface Candidate {
  /**
   * The package name.
   */
  name: string;

  /**
   * The version, or `undefined` if the manifest has none.
   */
  version: string | undefined;

  /**
   * Whether the package is private.
   */
  private: boolean;

  /**
   * The path relative to the root; an empty string for the root package.
   */
  relativePath: string;

  /**
   * The absolute path of the package folder.
   */
  absolutePath: string;

  /**
   * The folder name.
   */
  folderName: string;

  /**
   * Whether the package is the root package.
   */
  isRoot: boolean;

  /**
   * The manifest as read, without normalizing it.
   */
  packageJson: PackageJson;
}

/**
 * The candidates of a repository.
 */
export interface Candidates {
  /**
   * The absolute path of the root: the monorepo root, or the single package.
   */
  root: string;

  /**
   * Whether the root is a monorepo.
   */
  monorepo: boolean;

  /**
   * The candidates, sorted by path.
   */
  packages: Candidate[];

  /**
   * The manifest of the root, for hints; `undefined` if it cannot be read.
   */
  rootManifest: PackageJson | undefined;
}

/**
 * The selected package with its changelog.
 */
export interface SelectedPackage extends Candidate {
  /**
   * The absolute path of the changelog, whether it exists or not.
   */
  changelog: string;

  /**
   * Whether the changelog exists and is a file.
   */
  hasChangelog: boolean;
}

/**
 * The outputs of the action, by name.
 */
export type ActionOutputs = Record<
  | 'name'
  | 'slug'
  | 'dir'
  | 'path'
  | 'version'
  | 'private'
  | 'manifest'
  | 'changelog'
  | 'has-changelog'
  | 'root'
  | 'monorepo'
  | 'package-json',
  string
>;

import { realpath } from 'node:fs/promises';
import { relative } from 'node:path';
import { cwd } from 'node:process';

import { truncateList } from '@simbo/github-actions-report';
import { displayPath } from '@simbo/monorepo-utils';
import { plural } from '@simbo/plural';

import { readRootManifest } from './find-candidates.js';
import { MAX_LISTED_PACKAGES } from './workspace-package-constants.js';
import type { Candidate, Candidates, Selectors } from './workspace-package.types.js';

/**
 * Returns a package name without its scope.
 *
 * @param name - The package name.
 * @returns The name without `@scope/`.
 */
export function slugOf(name: string): string {
  return name.replace(/^@[^/]*\//, '');
}

/**
 * Selects the one candidate that matches every given selector; without any
 * selector, the only candidate.
 *
 * @param candidates - The candidates of the repository.
 * @param selectors - The selectors.
 * @param includeRoot - Whether the root package of a monorepo is a candidate, for the hint.
 * @returns The selected candidate.
 * @throws {Error} if no or more than one candidate matches, or no selector is given for several candidates.
 */
export async function selectPackage(
  candidates: Candidates,
  selectors: Selectors,
  includeRoot: boolean,
): Promise<Candidate> {
  const { packages } = candidates;
  const given = describeSelectors(selectors);

  if (given === undefined) {
    if (packages.length === 1) return packages[0];
    const root = await displayRelative(candidates.root);
    throw new Error(
      `Missing input: pass "name", "slug", or "dir" to select one of the ${plural(packages.length, 'package')} at "${root}".`,
    );
  }

  const matches = packages.filter(pkg => matchesAll(pkg, selectors));
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) {
    throw new Error(
      `${plural(matches.length, 'package')} match ${given}: ${listPackages(matches)}. Select the package by "name", or by its path in "dir".`,
    );
  }
  const listed = packages.length > 0 ? ` Packages: ${listPackages(packages)}.` : ' There are no packages.';
  throw new Error(`No package matches ${given}.${listed}${await hints(candidates, selectors, includeRoot)}`);
}

/**
 * Checks whether a candidate matches every given selector.
 *
 * @param pkg - The candidate.
 * @param selectors - The selectors.
 * @returns Whether it matches.
 */
function matchesAll(
  pkg: Pick<Candidate, 'name' | 'relativePath' | 'folderName' | 'isRoot'>,
  selectors: Selectors,
): boolean {
  const { name, slug, dir } = selectors;
  if (name !== undefined && pkg.name !== name) return false;
  if (slug !== undefined && slugOf(pkg.name) !== slug) return false;
  if (dir !== undefined) {
    // The root package has no folder name, as `{dir}` in `version-bumps`.
    const value = dir.kind === 'path' ? pkg.relativePath : pkg.isRoot ? undefined : pkg.folderName;
    if (value !== dir.value) return false;
  }
  return true;
}

/**
 * Describes the given selectors for messages, such as `name "a" and dir "b"`.
 *
 * @param selectors - The selectors.
 * @returns The description, or `undefined` if no selector is given.
 */
function describeSelectors(selectors: Selectors): string | undefined {
  const parts = [
    selectors.name === undefined ? undefined : `name "${selectors.name}"`,
    selectors.slug === undefined ? undefined : `slug "${selectors.slug}"`,
    selectors.dir === undefined ? undefined : `dir "${selectors.dir.input}"`,
  ].filter(part => part !== undefined);
  return parts.length === 0 ? undefined : parts.join(' and ');
}

/**
 * Lists packages by name and path, shortened to a maximum.
 *
 * @param packages - The packages.
 * @returns The list.
 */
function listPackages(packages: Candidate[]): string {
  return truncateList(
    packages.map(pkg => `${pkg.name} (${displayPath(pkg.relativePath)})`),
    MAX_LISTED_PACKAGES,
  );
}

/**
 * Gets the hints for a selection without match: the root package that counts
 * only with "include-root", and npm or Yarn workspaces read as a single
 * package because their lockfile is missing.
 *
 * @param candidates - The candidates of the repository.
 * @param selectors - The selectors.
 * @param includeRoot - Whether the root package of a monorepo is a candidate.
 * @returns The hints with a leading space, or an empty string.
 */
async function hints(candidates: Candidates, selectors: Selectors, includeRoot: boolean): Promise<string> {
  if (!candidates.monorepo) {
    const hint = await lockfileHint(candidates);
    return hint === undefined ? '' : ` ${hint}`;
  }
  if (includeRoot) return '';
  const name = (await readRootManifest(candidates))?.name;
  if (typeof name !== 'string') return '';
  const root = { name, relativePath: '', folderName: '', isRoot: true };
  return matchesAll(root, selectors) ? ` The root package "${name}" counts only with "include-root: true".` : '';
}

/**
 * Gets the hint for npm or Yarn workspaces that are read as a single package
 * because their lockfile is missing.
 *
 * @param candidates - The candidates of the repository.
 * @returns The hint, or `undefined` if the root is a monorepo or its package has no "workspaces".
 */
export async function lockfileHint(candidates: Candidates): Promise<string | undefined> {
  if (candidates.monorepo) return undefined;
  const rootPackage = candidates.packages.find(pkg => pkg.isRoot);
  if (rootPackage?.packageJson.workspaces === undefined) return undefined;
  const root = await displayRelative(candidates.root);
  return `The package.json at "${root}" has "workspaces", but no lockfile, so it is read as a single package.`;
}

/**
 * Shows a path relative to the working directory of the job, with symbolic
 * links of the working directory resolved like the paths of the candidates.
 *
 * @param path - The absolute path, with symbolic links resolved.
 * @returns The relative path, or `.` for the working directory.
 */
export async function displayRelative(path: string): Promise<string> {
  const base = await realpath(cwd());
  return displayPath(relative(base, path));
}

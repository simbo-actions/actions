import { describe, expect, it } from 'vitest';

import { selectPackage, slugOf } from './select-package.js';
import type { Candidate, Candidates, DirSelector, Selectors } from './workspace-package.types.js';

const ROOT = '/repo';

/**
 * Builds a candidate.
 *
 * @param name - The package name.
 * @param relativePath - The path relative to the root.
 * @returns The candidate.
 */
function candidate(name: string, relativePath: string): Candidate {
  const folderName = relativePath === '' ? 'repo' : (relativePath.split('/').at(-1) ?? '');
  return {
    name,
    version: '1.0.0',
    private: false,
    relativePath,
    absolutePath: relativePath === '' ? ROOT : `${ROOT}/${relativePath}`,
    folderName,
    isRoot: relativePath === '',
    packageJson: { name },
  };
}

/**
 * Builds the candidates of a repository.
 *
 * @param packages - The candidates.
 * @param fields - Fields to override.
 * @returns The candidates.
 */
function candidates(packages: Candidate[], fields: Partial<Candidates> = {}): Candidates {
  return { root: ROOT, monorepo: true, packages, rootManifest: { name: 'root' }, ...fields };
}

/**
 * Builds selectors.
 *
 * @param fields - The given selectors.
 * @returns The selectors.
 */
function select(fields: Partial<Selectors>): Selectors {
  return { name: undefined, slug: undefined, dir: undefined, ...fields };
}

/**
 * Builds a dir selector.
 *
 * @param input - The input.
 * @returns The selector.
 */
function dir(input: string): DirSelector {
  return input.includes('/') ? { kind: 'path', value: input, input } : { kind: 'folder', value: input, input };
}

const A = candidate('@scope/a', 'packages/a');
const B = candidate('b', 'packages/b');
const UTILS_A = candidate('@a/utils', 'packages/utils');
const UTILS_B = candidate('@b/utils', 'tools/utils');
const MONOREPO = candidates([A, B, UTILS_A, UTILS_B]);

describe('slugOf', () => {
  it.each([
    ['@scope/name', 'name'],
    ['name', 'name'],
  ])('returns the name without scope of "%s"', (name, slug) => {
    expect(slugOf(name)).toBe(slug);
  });
});

describe('selectPackage', () => {
  it.each([
    ['name', select({ name: '@scope/a' }), A],
    ['unscoped name', select({ name: 'b' }), B],
    ['slug', select({ slug: 'a' }), A],
    ['folder name', select({ dir: dir('b') }), B],
    ['path', select({ dir: dir('tools/utils') }), UTILS_B],
    ['name and dir', select({ name: '@scope/a', dir: dir('a') }), A],
    ['slug and path', select({ slug: 'utils', dir: dir('packages/utils') }), UTILS_A],
  ])('selects by %s', (_case, selectors, expected) => {
    expect(selectPackage(MONOREPO, selectors, false)).toBe(expected);
  });

  it('selects the only candidate without selectors', () => {
    const single = candidate('app', '');
    expect(selectPackage(candidates([single], { monorepo: false }), select({}), false)).toBe(single);
  });

  it('fails without selectors for several candidates and names their count of candidates without selectors', () => {
    expect(() => selectPackage(MONOREPO, select({}), false)).toThrow(
      /^Missing input: pass "name", "slug", or "dir" to select one of the 4 packages at ".+"\.$/,
    );
  });

  it('fails for an ambiguous slug and names the matches', () => {
    expect(() => selectPackage(MONOREPO, select({ slug: 'utils' }), false)).toThrow(
      '2 packages match slug "utils": @a/utils (packages/utils), @b/utils (tools/utils). Select the package by "name", or by its path in "dir".',
    );
  });

  it('fails for an ambiguous folder name', () => {
    expect(() => selectPackage(MONOREPO, select({ dir: dir('utils') }), false)).toThrow('2 packages match dir "utils"');
  });

  it('fails without a match and lists the packages', () => {
    expect(() => selectPackage(MONOREPO, select({ dir: dir('nme') }), false)).toThrow(
      'No package matches dir "nme". Packages: @scope/a (packages/a), b (packages/b), @a/utils (packages/utils), @b/utils (tools/utils).',
    );
  });

  it('fails for selectors that contradict each other', () => {
    expect(() => selectPackage(MONOREPO, select({ name: '@scope/a', slug: 'b', dir: dir('a') }), false)).toThrow(
      'No package matches name "@scope/a" and slug "b" and dir "a".',
    );
  });

  it('shortens a long list of packages', () => {
    const many = candidates(Array.from({ length: 13 }, (_, index) => candidate(`p${index}`, `packages/p${index}`)));
    expect(() => selectPackage(many, select({ name: 'x' }), false)).toThrow(/p9 \(packages\/p9\), and 3 more\.$/);
  });

  it('fails without any package', () => {
    expect(() => selectPackage(candidates([]), select({ name: 'x' }), false)).toThrow(
      'No package matches name "x". There are no packages.',
    );
  });

  it('never matches the root package by folder name', () => {
    const root = candidate('root', '');
    expect(() => selectPackage(candidates([root, A]), select({ dir: dir('repo') }), true)).toThrow(
      'No package matches dir "repo".',
    );
  });

  it('hints at "include-root" if the root package would match', () => {
    expect(() => selectPackage(MONOREPO, select({ name: 'root' }), false)).toThrow(
      'The root package "root" counts only with "include-root: true".',
    );
  });

  it('gives no root hint if the root package does not match', () => {
    expect(() => selectPackage(MONOREPO, select({ name: 'other' }), false)).not.toThrow('include-root');
  });

  it('gives no root hint with "include-root"', () => {
    expect(() => selectPackage(MONOREPO, select({ name: 'root' }), true)).not.toThrow('include-root');
  });

  it('hints at a missing lockfile of workspaces read as a single package', () => {
    const single = candidates([candidate('root', '')], {
      monorepo: false,
      rootManifest: { name: 'root', workspaces: ['packages/*'] },
    });
    expect(() => selectPackage(single, select({ dir: dir('a') }), false)).toThrow(
      /has "workspaces", but no lockfile, so it is read as a single package\.$/,
    );
  });

  it('gives no hint without a root manifest', () => {
    expect(() => selectPackage(candidates([A], { rootManifest: undefined }), select({ name: 'root' }), false)).toThrow(
      /^No package matches name "root"\. Packages: @scope\/a \(packages\/a\)\.$/,
    );
  });
});

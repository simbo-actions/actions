import { realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { afterEach, describe, expect, it } from 'vitest';

import { createWorkspace, type Workspace } from '../tests/fixtures.js';

import { displayRelative, lockfileHint, selectPackage, slugOf } from './select-package.js';
import type { Candidate, Candidates, DirSelector, Selectors } from './workspace-package.types.js';

const ROOT = '/repo';

let workspace: Workspace | undefined;

afterEach(async () => {
  await workspace?.cleanup();
  workspace = undefined;
});

/**
 * Builds a candidate.
 *
 * @param name - The package name.
 * @param relativePath - The path relative to the root.
 * @param packageJson - Fields of the manifest besides the name.
 * @returns The candidate.
 */
function candidate(name: string, relativePath: string, packageJson: object = {}): Candidate {
  const folderName = relativePath === '' ? 'repo' : (relativePath.split('/').at(-1) ?? '');
  return {
    name,
    version: '1.0.0',
    private: false,
    relativePath,
    absolutePath: relativePath === '' ? ROOT : `${ROOT}/${relativePath}`,
    folderName,
    isRoot: relativePath === '',
    packageJson: { name, ...packageJson },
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
  return { root: ROOT, monorepo: true, packages, ...fields };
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

/**
 * Selects a package and returns the message of the error.
 *
 * @param repo - The candidates.
 * @param fields - The given selectors, with `dir` as input.
 * @param fields.name - The package name.
 * @param fields.slug - The package name without scope.
 * @param fields.dir - The input "dir".
 * @param includeRoot - Whether the root package of a monorepo is a candidate.
 * @returns The message.
 */
async function failure(
  repo: Candidates,
  fields: { name?: string; slug?: string; dir?: string },
  includeRoot = false,
): Promise<string> {
  const selectors = select({ ...fields, dir: fields.dir === undefined ? undefined : dir(fields.dir) });
  try {
    await selectPackage(repo, selectors, includeRoot);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('The selection did not fail.');
}

/**
 * Builds a monorepo whose root has a manifest on disk.
 *
 * @returns The candidates.
 */
async function monorepoOnDisk(): Promise<Candidates> {
  workspace = await createWorkspace({ 'package.json': { name: 'root', private: true } });
  return candidates([A], { root: workspace.dir });
}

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
  ])('selects by %s', async (_case, selectors, expected) => {
    await expect(selectPackage(MONOREPO, selectors, false)).resolves.toBe(expected);
  });

  it('selects the only candidate without selectors', async () => {
    const single = candidate('app', '');
    await expect(selectPackage(candidates([single], { monorepo: false }), select({}), false)).resolves.toBe(single);
  });

  it('fails without selectors for several candidates and names their count', async () => {
    expect(await failure(MONOREPO, {})).toMatch(
      /^Missing input: pass "name", "slug", or "dir" to select one of the 4 packages at ".+"\.$/,
    );
  });

  it('fails for an ambiguous slug and names the matches', async () => {
    expect(await failure(MONOREPO, { slug: 'utils' })).toMatch(
      '2 packages match slug "utils": @a/utils (packages/utils), @b/utils (tools/utils). Select the package by "name", or by its path in "dir".',
    );
  });

  it('fails for an ambiguous folder name', async () => {
    expect(await failure(MONOREPO, { dir: 'utils' })).toMatch('2 packages match dir "utils"');
  });

  it('fails without a match and lists the packages', async () => {
    expect(await failure(MONOREPO, { dir: 'nme' })).toMatch(
      'No package matches dir "nme". Packages: @scope/a (packages/a), b (packages/b), @a/utils (packages/utils), @b/utils (tools/utils).',
    );
  });

  it('fails for selectors that contradict each other', async () => {
    expect(await failure(MONOREPO, { name: '@scope/a', slug: 'b', dir: 'a' })).toMatch(
      'No package matches name "@scope/a" and slug "b" and dir "a".',
    );
  });

  it('shortens a long list of packages', async () => {
    const many = candidates(Array.from({ length: 13 }, (_, index) => candidate(`p${index}`, `packages/p${index}`)));
    expect(await failure(many, { name: 'x' })).toMatch(/p9 \(packages\/p9\), and 3 more\.$/);
  });

  it('fails without any package', async () => {
    expect(await failure(candidates([]), { name: 'x' }, true)).toMatch(
      'No package matches name "x". There are no packages.',
    );
  });

  it('never matches the root package by folder name', async () => {
    const root = candidate('root', '');
    expect(await failure(candidates([root, A]), { dir: 'repo' }, true)).toMatch(
      /^No package matches dir "repo"\. Packages: root \(\.\), @scope\/a \(packages\/a\)\.$/,
    );
  });

  it('hints at "include-root" if the root package would match', async () => {
    const repo = await monorepoOnDisk();
    expect(await failure(repo, { name: 'root' })).toMatch(
      'No package matches name "root". Packages: @scope/a (packages/a). The root package "root" counts only with "include-root: true".',
    );
  });

  it('gives no root hint if the root package does not match', async () => {
    const repo = await monorepoOnDisk();
    expect(await failure(repo, { name: 'other' })).toMatch(
      /^No package matches name "other"\. Packages: @scope\/a \(packages\/a\)\.$/,
    );
  });

  it('gives no root hint with "include-root"', async () => {
    const repo = await monorepoOnDisk();
    expect(await failure(repo, { name: 'root' }, true)).toMatch(
      /^No package matches name "root"\. Packages: @scope\/a \(packages\/a\)\.$/,
    );
  });

  it('gives no root hint if the root manifest cannot be read', async () => {
    expect(await failure(candidates([A]), { name: 'root' })).toMatch(
      /^No package matches name "root"\. Packages: @scope\/a \(packages\/a\)\.$/,
    );
  });

  it('hints at a missing lockfile of workspaces read as a single package', async () => {
    const single = candidates([candidate('root', '', { workspaces: ['packages/*'] })], { monorepo: false });
    expect(await failure(single, { dir: 'a' })).toMatch(
      /has "workspaces", but no lockfile, so it is read as a single package\.$/,
    );
  });

  it('gives no lockfile hint for a single package without workspaces', async () => {
    const single = candidates([candidate('root', '')], { monorepo: false });
    expect(await failure(single, { dir: 'a' })).toMatch(/^No package matches dir "a"\. Packages: root \(\.\)\.$/);
  });
});

describe('lockfileHint', () => {
  it('names the root of workspaces read as a single package', async () => {
    const single = candidates([candidate('root', '', { workspaces: ['packages/*'] })], { monorepo: false });
    await expect(lockfileHint(single)).resolves.toMatch(/^The package\.json at ".+" has "workspaces", but no lockfile/);
  });

  it('gives no hint for a monorepo', async () => {
    await expect(lockfileHint(MONOREPO)).resolves.toBeUndefined();
  });
});

describe('displayRelative', () => {
  it('shows a path relative to the working directory', async () => {
    const base = await realpath(cwd());
    await expect(displayRelative(join(base, 'packages/a'))).resolves.toBe('packages/a');
  });

  it('shows the working directory as "."', async () => {
    const base = await realpath(cwd());
    await expect(displayRelative(base)).resolves.toBe('.');
  });
});

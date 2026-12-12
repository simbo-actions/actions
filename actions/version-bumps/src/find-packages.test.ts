import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { monorepoFiles, packageFiles } from '../tests/fixtures.js';

import { findPackages, findRepository } from './find-packages.js';
import type { FoundPackages } from './version-bumps.types.js';

let repo: GitFixture | undefined;

/**
 * Creates a repository and runs Git of the code under test with its configuration.
 *
 * @param files - The files of the initial commit.
 * @returns The repository.
 */
async function createRepo(files: Record<string, string>): Promise<GitFixture> {
  repo = await createGitFixture({ files });
  for (const [name, value] of Object.entries(repo.env)) {
    vi.stubEnv(name, value);
  }
  return repo;
}

/**
 * Finds the repository from a working directory and its packages.
 *
 * @param workingDirectory - The working directory.
 * @param options - Whether the root package of a monorepo counts.
 * @param options.includeRoot - Whether the root package of a monorepo counts.
 * @returns The root and the packages.
 */
async function find(workingDirectory: string, options: { includeRoot: boolean }): Promise<FoundPackages> {
  return findPackages(await findRepository(workingDirectory), options);
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await repo?.cleanup();
  repo = undefined;
});

describe('findPackages', () => {
  it('finds the workspaces of a monorepo without its root package', async () => {
    const { dir } = await createRepo(
      monorepoFiles({
        'packages/b': { name: 'b', version: '1.0.0', private: true },
        'packages/a': { name: '@scope/a', version: '2.0.0' },
      }),
    );
    expect(await find(join(dir, 'packages/a'), { includeRoot: false })).toEqual({
      root: dir,
      monorepo: true,
      packages: [
        {
          name: '@scope/a',
          version: '2.0.0',
          private: false,
          path: 'packages/a',
          dir: 'a',
          absolutePath: join(dir, 'packages/a'),
        },
        {
          name: 'b',
          version: '1.0.0',
          private: true,
          path: 'packages/b',
          dir: 'b',
          absolutePath: join(dir, 'packages/b'),
        },
      ],
    });
  });

  it('adds the root package of a monorepo first, without a folder name', async () => {
    const { dir } = await createRepo(
      monorepoFiles({ 'packages/a': { name: 'a', version: '1.0.0' } }, { name: 'root', version: '3.0.0' }),
    );
    const { packages } = await find(dir, { includeRoot: true });
    expect(packages.map(({ name, path, dir: folder }) => ({ name, path, dir: folder }))).toEqual([
      { name: 'root', path: '.', dir: undefined },
      { name: 'a', path: 'packages/a', dir: 'a' },
    ]);
  });

  it('counts a root listed as workspace only with "include-root"', async () => {
    const { dir } = await createRepo({
      ...monorepoFiles({ 'packages/a': { name: 'a', version: '1.0.0' } }, { name: 'root', version: '3.0.0' }),
      'pnpm-workspace.yaml': "packages:\n  - '.'\n  - 'packages/*'\n",
    });
    const paths = async (includeRoot: boolean): Promise<string[]> =>
      (await find(dir, { includeRoot })).packages.map(({ path }) => path);
    expect(await paths(false)).toEqual(['packages/a']);
    expect(await paths(true)).toEqual(['.', 'packages/a']);
  });

  it('finds the single package outside a monorepo', async () => {
    const { dir } = await createRepo({ ...packageFiles('.', { name: 'single', version: '1.0.0' }), 'src/a.ts': '' });
    expect(await find(join(dir, 'src'), { includeRoot: false })).toEqual({
      root: dir,
      monorepo: false,
      packages: [{ name: 'single', version: '1.0.0', private: false, path: '.', dir: undefined, absolutePath: dir }],
    });
  });

  it('finds a monorepo in a subfolder of the Git repository', async () => {
    const files = monorepoFiles({ 'packages/a': { name: 'a', version: '1.0.0' } });
    const { dir } = await createRepo(
      Object.fromEntries(Object.entries(files).map(([path, content]) => [`js/${path}`, content])),
    );
    const result = await find(join(dir, 'js'), { includeRoot: false });
    expect(result.root).toBe(join(dir, 'js'));
    expect(result.packages.map(({ path }) => path)).toEqual(['packages/a']);
  });

  it('finds a package in a folder whose name starts with two dots', async () => {
    const { dir } = await createRepo(packageFiles('..config', { name: 'config', version: '1.0.0' }));
    const result = await find(join(dir, '..config'), { includeRoot: false });
    expect(result.root).toBe(join(dir, '..config'));
  });

  it('fails for a working directory that does not exist', async () => {
    const { dir } = await createRepo(packageFiles('.', { name: 'single', version: '1.0.0' }));
    await expect(find(join(dir, 'missing'), { includeRoot: false })).rejects.toThrow(
      `The working directory "${join(dir, 'missing')}" does not exist. Set "working-directory"`,
    );
  });

  it('fails for a workspace without a README', async () => {
    const { dir } = await createRepo(monorepoFiles({ 'packages/a': { name: 'a', version: '1.0.0' } }));
    await rm(join(dir, 'packages/a/README.md'));
    await expect(find(dir, { includeRoot: false })).rejects.toThrow('packages/a');
  });

  it('fails outside a Git repository', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'version-bumps-'));
    try {
      await expect(find(dir, { includeRoot: false })).rejects.toThrow(
        `"${dir}" is not inside a Git repository. Check out the repository first`,
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('fails without a package', async () => {
    const { dir } = await createRepo({ 'README.md': '# Test\n' });
    await expect(find(dir, { includeRoot: false })).rejects.toThrow(
      `No package.json found from "${dir}". Set "working-directory"`,
    );
  });

  it('fails for a package above the Git repository', async () => {
    const parent = await mkdtemp(join(tmpdir(), 'version-bumps-'));
    try {
      // Without a README, reading the outer package would fail with another error.
      await writeFile(
        join(parent, 'package.json'),
        packageFiles('.', { name: 'outer', version: '1.0.0' })['package.json'],
      );
      repo = await createGitFixture({ files: { 'README.md': '# Test\n' } });
      for (const [name, value] of Object.entries(repo.env)) {
        vi.stubEnv(name, value);
      }
      // The fixture lives in its own temporary folder; nest a repository in the package instead.
      const nested = join(parent, 'repo');
      await repo.git(['clone', '--quiet', repo.dir, nested]);
      await expect(find(nested, { includeRoot: false })).rejects.toThrow('is outside the Git repository at');
    } finally {
      await rm(parent, { recursive: true, force: true });
    }
  });
});

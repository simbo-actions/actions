import { mkdir, symlink } from 'node:fs/promises';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createWorkspace, monorepoFiles, type Workspace } from '../tests/fixtures.js';

import { findCandidates, readRootManifest } from './find-candidates.js';

let workspace: Workspace | undefined;

/**
 * Creates a workspace with files and uses it as the workspace of the runner.
 *
 * @param files - The files, by path.
 * @returns The workspace.
 */
async function setup(files: Record<string, string | object>): Promise<Workspace> {
  workspace = await createWorkspace(files);
  vi.stubEnv('GITHUB_WORKSPACE', workspace.dir);
  vi.stubEnv('RUNNER_TEMP', '');
  return workspace;
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await workspace?.cleanup();
  workspace = undefined;
});

describe('findCandidates', () => {
  it('finds the workspaces of a monorepo without its root package, sorted by path', async () => {
    const { dir } = await setup(
      monorepoFiles({
        'packages/b': { name: 'b', private: true },
        'packages/a': { name: '@scope/a', version: '1.2.3', publishConfig: { access: 'public' } },
      }),
    );
    expect(await findCandidates(dir, false)).toEqual({
      root: dir,
      monorepo: true,
      packages: [
        {
          name: '@scope/a',
          version: '1.2.3',
          private: false,
          relativePath: 'packages/a',
          absolutePath: join(dir, 'packages/a'),
          folderName: 'a',
          isRoot: false,
          packageJson: { name: '@scope/a', version: '1.2.3', publishConfig: { access: 'public' } },
        },
        {
          name: 'b',
          version: undefined,
          private: true,
          relativePath: 'packages/b',
          absolutePath: join(dir, 'packages/b'),
          folderName: 'b',
          isRoot: false,
          packageJson: { name: 'b', private: true },
        },
      ],
    });
  });

  it('finds the root package of a monorepo first with includeRoot', async () => {
    const { dir } = await setup(monorepoFiles({ 'packages/a': { name: 'a' } }));
    const { packages } = await findCandidates(join(dir, 'packages/a'), true);
    expect(packages.map(({ name, relativePath, isRoot }) => [name, relativePath, isRoot])).toEqual([
      ['root', '', true],
      ['a', 'packages/a', false],
    ]);
  });

  it('leaves out a root that is listed as a workspace without includeRoot', async () => {
    const { dir } = await setup({
      'package.json': { name: 'root' },
      'pnpm-workspace.yaml': "packages:\n  - '.'\n  - 'packages/*'\n",
      'packages/a/package.json': { name: 'a' },
    });
    expect((await findCandidates(dir, false)).packages.map(({ name }) => name)).toEqual(['a']);
    expect((await findCandidates(dir, true)).packages.map(({ name }) => name)).toEqual(['root', 'a']);
  });

  it('finds the nearest package outside a monorepo', async () => {
    const { dir } = await setup({ 'app/package.json': { name: 'app', version: '2.0.0' }, 'app/src/index.ts': '' });
    const result = await findCandidates(join(dir, 'app/src'), false);
    expect(result.root).toBe(join(dir, 'app'));
    expect(result.monorepo).toBe(false);
    expect(result.packages.map(({ name, relativePath, isRoot }) => [name, relativePath, isRoot])).toEqual([
      ['app', '', true],
    ]);
  });

  it('reads npm workspaces next to their lockfile', async () => {
    const { dir } = await setup({
      'package.json': { name: 'root', workspaces: ['packages/*'] },
      'package-lock.json': { lockfileVersion: 3 },
      'packages/a/package.json': { name: 'a' },
    });
    const result = await findCandidates(dir, false);
    expect(result.monorepo).toBe(true);
    expect(result.packages.map(({ name }) => name)).toEqual(['a']);
  });

  it('reads npm workspaces without lockfile as a single package', async () => {
    const { dir } = await setup({
      'package.json': { name: 'root', workspaces: ['packages/*'] },
      'packages/a/package.json': { name: 'a' },
    });
    const result = await findCandidates(dir, false);
    expect(result.monorepo).toBe(false);
    expect(result.packages.map(({ name }) => name)).toEqual(['root']);
  });

  it('leaves out excluded workspaces of pnpm', async () => {
    const { dir } = await setup({
      'package.json': { name: 'root' },
      'pnpm-workspace.yaml': "packages:\n  - 'packages/*'\n  - '!packages/old'\n",
      'packages/a/package.json': { name: 'a' },
      'packages/old/package.json': { name: 'old' },
    });
    expect((await findCandidates(dir, false)).packages.map(({ name }) => name)).toEqual(['a']);
  });

  it('finds the packages of a monorepo without a root package.json', async () => {
    const { dir } = await setup({
      'rush.json': { projects: [{ packageName: 'a', projectFolder: 'packages/a' }] },
      'packages/a/package.json': { name: 'a' },
    });
    const result = await findCandidates(dir, false);
    expect(result.packages.map(({ name }) => name)).toEqual(['a']);
    expect(await readRootManifest(result)).toBeUndefined();
  });

  it('fails for a working directory that does not exist', async () => {
    const { dir } = await setup({});
    await expect(findCandidates(join(dir, 'missing'), false)).rejects.toThrow(
      `The working directory "${join(dir, 'missing')}" does not exist. Set "working-directory" to a directory inside the checked out repository.`,
    );
  });

  it('fails for a working directory outside the workspace of the runner', async () => {
    const { dir } = await setup({ 'repo/package.json': { name: 'a' }, 'other/package.json': { name: 'b' } });
    vi.stubEnv('GITHUB_WORKSPACE', join(dir, 'repo'));
    await expect(findCandidates(join(dir, 'other'), false)).rejects.toThrow(
      `The working directory "${join(dir, 'other')}" is outside the workspace and the temporary directory of the runner.`,
    );
  });

  it('fails for a package above the workspace of the runner', async () => {
    const { dir } = await setup({ 'package.json': { name: 'above' } });
    await mkdir(join(dir, 'repo'));
    vi.stubEnv('GITHUB_WORKSPACE', join(dir, 'repo'));
    await expect(findCandidates(join(dir, 'repo'), false)).rejects.toThrow(
      `The package at "${dir}" is outside the workspace and the temporary directory of the runner.`,
    );
  });

  it('fails for a link out of the workspace of the runner', async () => {
    const { dir } = await setup({ 'outside/package.json': { name: 'a' } });
    await mkdir(join(dir, 'repo'));
    await symlink(join(dir, 'outside'), join(dir, 'repo/link'));
    vi.stubEnv('GITHUB_WORKSPACE', join(dir, 'repo'));
    await expect(findCandidates(join(dir, 'repo/link'), false)).rejects.toThrow(
      'is outside the workspace and the temporary directory of the runner',
    );
  });

  it('accepts the temporary directory of the runner', async () => {
    const { dir } = await setup({ 'temp/package.json': { name: 'a' } });
    vi.stubEnv('GITHUB_WORKSPACE', join(dir, 'missing'));
    vi.stubEnv('RUNNER_TEMP', join(dir, 'temp'));
    expect((await findCandidates(join(dir, 'temp'), false)).packages.map(({ name }) => name)).toEqual(['a']);
  });

  it('fails without a package.json', async () => {
    const { dir } = await setup({ 'src/index.ts': '' });
    await expect(findCandidates(join(dir, 'src'), false)).rejects.toThrow(
      `No package.json found from "${join(dir, 'src')}". Check out the repository first, or set "working-directory" to a directory inside the package or monorepo.`,
    );
  });

  it('reports every manifest that cannot be read, in the order of the packages', async () => {
    const { dir } = await setup(
      monorepoFiles({
        'packages/a': { name: ' ' },
        'packages/b': { name: 'b' },
        'packages/c': { name: 'c', version: 3 },
      }),
    );
    await expect(findCandidates(dir, false)).rejects.toThrow(
      'Failed to read packages: packages/a ("name" is missing), packages/c ("version" is not a string)',
    );
  });

  it('reports a single manifest that cannot be read', async () => {
    const { dir } = await setup({ 'package.json': { name: 'a', version: false } });
    await expect(findCandidates(dir, false)).rejects.toThrow('Failed to read package: . ("version" is not a string)');
  });

  it('builds the paths of the candidates from the root with symbolic links resolved', async () => {
    const { dir } = await setup({ 'real/package.json': { name: 'a' } });
    await symlink(join(dir, 'real'), join(dir, 'link'));
    const result = await findCandidates(join(dir, 'link'), false);
    expect(result.root).toBe(join(dir, 'real'));
    expect(result.packages[0]?.absolutePath).toBe(join(dir, 'real'));
  });
});

describe('readRootManifest', () => {
  it('takes the manifest of the root package from the candidates', async () => {
    const { dir } = await setup(monorepoFiles({ 'packages/a': { name: 'a' } }));
    expect(await readRootManifest(await findCandidates(dir, true))).toEqual({ name: 'root', private: true });
  });

  it('reads the manifest of a root that is no candidate', async () => {
    const { dir } = await setup(monorepoFiles({ 'packages/a': { name: 'a' } }));
    expect(await readRootManifest(await findCandidates(dir, false))).toEqual({ name: 'root', private: true });
  });
});

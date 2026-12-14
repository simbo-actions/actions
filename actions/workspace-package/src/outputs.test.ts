import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { createWorkspace, type Workspace } from '../tests/fixtures.js';

import { toOutputs, withChangelog } from './outputs.js';
import type { Candidate, Candidates } from './workspace-package.types.js';

let workspace: Workspace | undefined;

afterEach(async () => {
  await workspace?.cleanup();
  workspace = undefined;
});

/**
 * Builds a candidate in a folder.
 *
 * @param root - The absolute path of the root.
 * @param relativePath - The path relative to the root.
 * @returns The candidate.
 */
function candidate(root: string, relativePath: string): Candidate {
  const isRoot = relativePath === '';
  return {
    name: '@scope/a',
    version: isRoot ? undefined : '1.2.3',
    private: isRoot,
    relativePath,
    absolutePath: isRoot ? root : join(root, relativePath),
    folderName: isRoot ? 'repo' : 'a',
    isRoot,
    packageJson: { name: '@scope/a', publishConfig: { access: 'public' } },
  };
}

describe('withChangelog', () => {
  it('finds the changelog', async () => {
    workspace = await createWorkspace({ 'packages/a/CHANGELOG.md': '# a\n' });
    const pkg = await withChangelog(candidate(workspace.dir, 'packages/a'));
    expect(pkg.changelog).toBe(join(workspace.dir, 'packages/a/CHANGELOG.md'));
    expect(pkg.hasChangelog).toBe(true);
  });

  it('keeps the path of a missing changelog', async () => {
    workspace = await createWorkspace({ 'packages/a/package.json': '{}' });
    const pkg = await withChangelog(candidate(workspace.dir, 'packages/a'));
    expect(pkg.changelog).toBe(join(workspace.dir, 'packages/a/CHANGELOG.md'));
    expect(pkg.hasChangelog).toBe(false);
  });

  it('does not count a directory as changelog', async () => {
    workspace = await createWorkspace();
    await mkdir(join(workspace.dir, 'packages/a/CHANGELOG.md'), { recursive: true });
    expect((await withChangelog(candidate(workspace.dir, 'packages/a'))).hasChangelog).toBe(false);
  });
});

describe('toOutputs', () => {
  const candidates: Candidates = { root: '/repo', monorepo: true, packages: [], rootManifest: undefined };

  it('builds the outputs of a workspace', () => {
    const pkg = { ...candidate('/repo', 'packages/a'), changelog: '/repo/packages/a/CHANGELOG.md', hasChangelog: true };
    expect(toOutputs(pkg, candidates)).toEqual({
      name: '@scope/a',
      slug: 'a',
      dir: 'a',
      path: 'packages/a',
      version: '1.2.3',
      private: 'false',
      manifest: '/repo/packages/a/package.json',
      changelog: '/repo/packages/a/CHANGELOG.md',
      'has-changelog': 'true',
      root: '/repo',
      monorepo: 'true',
      'package-json': '{"name":"@scope/a","publishConfig":{"access":"public"}}',
    });
  });

  it('builds the outputs of the root package', () => {
    const pkg = { ...candidate('/repo', ''), changelog: '/repo/CHANGELOG.md', hasChangelog: false };
    expect(toOutputs(pkg, { ...candidates, monorepo: false })).toMatchObject({
      dir: '',
      path: '.',
      version: '',
      private: 'true',
      manifest: '/repo/package.json',
      'has-changelog': 'false',
      monorepo: 'false',
    });
  });
});

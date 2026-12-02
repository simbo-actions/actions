import { tmpdir } from 'node:os';

import { cloneGitFixture, createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { countCommits, hasCommit, isShallowRepository, listRemoteBranches } from './git.js';

let origin: GitFixture;
let clone: GitFixture;
let shallow: GitFixture;

beforeAll(async () => {
  origin = await createGitFixture();
  await origin.git(['commit', '--quiet', '--allow-empty', '-m', 'first']);
  await origin.git(['switch', '--quiet', '--create', 'feature']);
  await origin.git(['commit', '--quiet', '--allow-empty', '-m', 'second']);
  await origin.git(['commit', '--quiet', '--allow-empty', '-m', 'third']);
  [clone, shallow] = await Promise.all([
    cloneGitFixture(origin.dir, { args: ['--no-local'] }),
    cloneGitFixture(`file://${origin.dir}`, { args: ['--depth=1'] }),
  ]);
});

afterAll(async () => {
  await Promise.all([origin, clone, shallow].map(async fixture => fixture.cleanup()));
});

describe('isShallowRepository', () => {
  it('detects a complete and a shallow clone', async () => {
    expect(await isShallowRepository(clone.dir)).toBe(false);
    expect(await isShallowRepository(shallow.dir)).toBe(true);
  });

  it('fails outside of a Git repository', async () => {
    await expect(isShallowRepository(tmpdir())).rejects.toThrow('is not a Git repository');
  });
});

describe('hasCommit', () => {
  it('finds existing commits only', async () => {
    expect(await hasCommit(clone.dir, await clone.git(['rev-parse', 'HEAD']))).toBe(true);
    expect(await hasCommit(clone.dir, '1'.repeat(40))).toBe(false);
  });
});

describe('countCommits', () => {
  it('counts the commits of a range', async () => {
    expect(await countCommits(clone.dir, ['origin/main..origin/feature'])).toBe(2);
  });

  it('counts the commits that no other remote branch contains', async () => {
    const head = await clone.git(['rev-parse', 'origin/feature']);
    expect(await countCommits(clone.dir, [head, '--not', '--exclude=*/HEAD', '--exclude=*/feature', '--remotes'])).toBe(
      2,
    );
  });

  it('fails for unknown revisions', async () => {
    await expect(countCommits(clone.dir, ['unknown..HEAD'])).rejects.toThrow(
      'Git cannot list the commits of "unknown..HEAD".',
    );
  });
});

describe('listRemoteBranches', () => {
  it('lists the remote-tracking branches', async () => {
    expect(await listRemoteBranches(clone.dir)).toEqual(['origin/HEAD', 'origin/feature', 'origin/main']);
  });
});

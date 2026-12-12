import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { cloneGitFixture, createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { resolveCommit } from '@simbo/git-repository';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveBase } from './resolve-base.js';

vi.mock('@simbo/git-repository', async importOriginal => {
  const original = await importOriginal<typeof import('@simbo/git-repository')>();
  return { ...original, resolveCommit: vi.fn(original.resolveCommit) };
});

let repo: GitFixture;

beforeEach(async () => {
  repo = await createGitFixture({ files: { 'a.txt': 'a\n' } });
  for (const [name, value] of Object.entries(repo.env)) {
    vi.stubEnv(name, value);
  }
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await repo.cleanup();
});

describe('resolveBase', () => {
  it('resolves a revision to its commit', async () => {
    const first = await repo.git(['rev-parse', 'HEAD']);
    const second = await repo.commit('second', { 'b.txt': 'b\n' });
    expect(await resolveBase('HEAD', repo.dir)).toBe(second);
    expect(await resolveBase('HEAD~1', repo.dir)).toBe(first);
  });

  it('fails for an unknown revision', async () => {
    await expect(resolveBase('missing', repo.dir)).rejects.toThrow(
      /^The base "missing" is not a commit in this repository\.$/,
    );
  });

  it('adds a hint in a shallow clone', async () => {
    await repo.commit('second', { 'b.txt': 'b\n' });
    await using clone = await cloneGitFixture(`file://${repo.dir}`, { args: ['--depth', '1'] });
    await expect(resolveBase('HEAD~1', clone.dir)).rejects.toThrow(
      'The base "HEAD~1" is not a commit in the fetched history. The checkout is shallow; fetch the history',
    );
  });

  it('passes on other errors', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'version-bumps-'));
    try {
      await expect(resolveBase('HEAD', dir)).rejects.toMatchObject({ reason: 'no-repository' });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('passes on errors that are not about the repository', async () => {
    vi.mocked(resolveCommit).mockRejectedValueOnce(new TypeError('unexpected'));
    await expect(resolveBase('HEAD', repo.dir)).rejects.toThrow(new TypeError('unexpected'));
  });
});

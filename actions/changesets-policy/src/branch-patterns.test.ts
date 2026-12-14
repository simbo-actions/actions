import { createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { findBranchOfRef, matchesBranch } from './branch-patterns.js';

describe('matchesBranch', () => {
  it.each([
    ['main', ['main'], true],
    ['main', ['master', 'main'], true],
    ['mainline', ['main'], false],
    ['release/1.x', ['release/*'], true],
    ['release/1.x/fix', ['release/*'], false],
    ['release/1.x/fix', ['release/**'], true],
    ['feat/a', ['*'], false],
    ['feat/a', ['**'], true],
    ['v1.0', ['v1.0'], true],
    ['v100', ['v1.0'], false],
    ['main', [], false],
  ])('matches "%s" against %j: %s', (branch, patterns, expected) => {
    expect(matchesBranch(branch, patterns)).toBe(expected);
  });
});

describe('findBranchOfRef', () => {
  let repo: GitFixture;

  beforeAll(async () => {
    repo = await createGitFixture({ files: { 'README.md': '# Test\n' } });
    await repo.git(['remote', 'add', 'origin', 'https://example.com/origin.git']);
    await repo.git(['remote', 'add', 'up/stream', 'https://example.com/upstream.git']);
    await repo.git(['update-ref', 'refs/remotes/origin/release/1.x', 'HEAD']);
    await repo.git(['update-ref', 'refs/remotes/up/stream/main', 'HEAD']);
  });

  afterAll(async () => {
    await repo.cleanup();
  });

  it.each([
    ['refs/heads/main', 'main'],
    ['refs/heads/release/1.x', 'release/1.x'],
    ['origin/release/1.x', 'release/1.x'],
    ['refs/remotes/origin/release/1.x', 'release/1.x'],
    ['up/stream/main', 'main'],
    ['refs/remotes/up/stream/main', 'main'],
    ['origin/missing', ''],
    ['refs/tags/v1.0.0', ''],
    ['main', ''],
    ['HEAD~1', ''],
  ])('reads the branch of "%s": "%s"', async (ref, expected) => {
    expect(await findBranchOfRef(repo.dir, ref)).toBe(expected);
  });
});

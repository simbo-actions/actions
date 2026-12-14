import { describe, expect, it } from 'vitest';

import { branchOfRef, matchesBranch } from './branch-patterns.js';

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

describe('branchOfRef', () => {
  it.each([
    ['refs/heads/main', 'main'],
    ['refs/heads/release/1.x', 'release/1.x'],
    ['refs/remotes/origin/main', 'main'],
    ['refs/remotes/upstream/release/1.x', 'release/1.x'],
    ['origin/release/1.x', 'release/1.x'],
    ['refs/remotes/origin', ''],
    ['refs/tags/v1.0.0', ''],
    ['main', ''],
    ['HEAD~1', ''],
    ['0123456789abcdef0123456789abcdef01234567', ''],
  ])('reads the branch of "%s": "%s"', (ref, expected) => {
    expect(branchOfRef(ref)).toBe(expected);
  });
});

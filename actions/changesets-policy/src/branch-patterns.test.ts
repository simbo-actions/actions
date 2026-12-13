import { describe, expect, it } from 'vitest';

import { matchesBranch } from './branch-patterns.js';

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

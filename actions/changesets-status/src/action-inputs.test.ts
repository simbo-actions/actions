import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';

describe('parseActionInputs', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('applies defaults', () => {
    expect(parseActionInputs()).toEqual({ workingDirectory: '.', since: undefined, failOnProblems: true });
  });

  it('parses all inputs', () => {
    vi.stubEnv('INPUT_WORKING-DIRECTORY', 'repo');
    vi.stubEnv('INPUT_SINCE', 'origin/main');
    vi.stubEnv('INPUT_FAIL-ON-PROBLEMS', 'false');
    expect(parseActionInputs()).toEqual({ workingDirectory: 'repo', since: 'origin/main', failOnProblems: false });
  });

  it('fails for an invalid boolean', () => {
    vi.stubEnv('INPUT_FAIL-ON-PROBLEMS', 'maybe');
    expect(() => parseActionInputs()).toThrow('fail-on-problems');
  });
});

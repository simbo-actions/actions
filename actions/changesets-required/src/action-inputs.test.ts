import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';

describe('parseActionInputs', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('applies defaults', () => {
    expect(parseActionInputs()).toEqual({
      workingDirectory: '.',
      base: '',
      require: 'changed-packages',
      exemptAuthors: [],
      exemptLabels: [],
      allowEmpty: false,
      failOnUnsatisfied: true,
    });
  });

  it('parses all inputs', () => {
    vi.stubEnv('INPUT_WORKING-DIRECTORY', 'repo');
    vi.stubEnv('INPUT_BASE', 'origin/main');
    vi.stubEnv('INPUT_REQUIRE', 'Always');
    vi.stubEnv('INPUT_EXEMPT-AUTHORS', 'dependabot[bot]\n\n  renovate[bot]  \n');
    vi.stubEnv('INPUT_EXEMPT-LABELS', 'no-release');
    vi.stubEnv('INPUT_ALLOW-EMPTY', 'true');
    vi.stubEnv('INPUT_FAIL-ON-UNSATISFIED', 'false');
    expect(parseActionInputs()).toEqual({
      workingDirectory: 'repo',
      base: 'origin/main',
      require: 'always',
      exemptAuthors: ['dependabot[bot]', 'renovate[bot]'],
      exemptLabels: ['no-release'],
      allowEmpty: true,
      failOnUnsatisfied: false,
    });
  });

  it('fails for an unknown mode', () => {
    vi.stubEnv('INPUT_REQUIRE', 'sometimes');
    expect(() => parseActionInputs()).toThrow('require');
  });
});

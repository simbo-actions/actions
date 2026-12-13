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
      allowChanged: false,
      forbidConsumed: true,
      consumedMatch: 'contents',
      releasedBranches: [],
      failOnViolations: true,
    });
  });

  it('parses all inputs', () => {
    vi.stubEnv('INPUT_WORKING-DIRECTORY', 'repo');
    vi.stubEnv('INPUT_BASE', 'origin/main');
    vi.stubEnv('INPUT_REQUIRE', 'Always');
    vi.stubEnv('INPUT_EXEMPT-AUTHORS', 'dependabot[bot]\r\n\n  renovate[bot]  \r');
    vi.stubEnv('INPUT_EXEMPT-LABELS', 'no-release');
    vi.stubEnv('INPUT_ALLOW-EMPTY', 'true');
    vi.stubEnv('INPUT_ALLOW-CHANGED', 'true');
    vi.stubEnv('INPUT_FORBID-CONSUMED', 'false');
    vi.stubEnv('INPUT_CONSUMED-MATCH', 'Path');
    vi.stubEnv('INPUT_RELEASED-BRANCHES', 'main\nrelease/*');
    vi.stubEnv('INPUT_FAIL-ON-VIOLATIONS', 'false');
    expect(parseActionInputs()).toEqual({
      workingDirectory: 'repo',
      base: 'origin/main',
      require: 'always',
      exemptAuthors: ['dependabot[bot]', 'renovate[bot]'],
      exemptLabels: ['no-release'],
      allowEmpty: true,
      allowChanged: true,
      forbidConsumed: false,
      consumedMatch: 'path',
      releasedBranches: ['main', 'release/*'],
      failOnViolations: false,
    });
  });

  it('fails for an unknown match of consumed changesets', () => {
    vi.stubEnv('INPUT_CONSUMED-MATCH', 'name');
    expect(() => parseActionInputs()).toThrow('consumed-match');
  });

  it('fails for an unknown mode', () => {
    vi.stubEnv('INPUT_REQUIRE', 'sometimes');
    expect(() => parseActionInputs()).toThrow('require');
  });
});

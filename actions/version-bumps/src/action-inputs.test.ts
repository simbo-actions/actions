import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';

describe('parseActionInputs', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('applies defaults', () => {
    expect(parseActionInputs()).toEqual({
      base: 'HEAD',
      tagFormat: 'v{version}',
      workingDirectory: '.',
      includeRoot: false,
      includePrivate: true,
      allowPrerelease: false,
      failOnNone: true,
    });
  });

  it('parses all inputs', () => {
    vi.stubEnv('INPUT_BASE', 'HEAD~1');
    vi.stubEnv('INPUT_TAG-FORMAT', '{name}/v{version}');
    vi.stubEnv('INPUT_WORKING-DIRECTORY', 'repo');
    vi.stubEnv('INPUT_INCLUDE-ROOT', 'true');
    vi.stubEnv('INPUT_INCLUDE-PRIVATE', 'false');
    vi.stubEnv('INPUT_ALLOW-PRERELEASE', 'true');
    vi.stubEnv('INPUT_FAIL-ON-NONE', 'false');
    expect(parseActionInputs()).toEqual({
      base: 'HEAD~1',
      tagFormat: '{name}/v{version}',
      workingDirectory: 'repo',
      includeRoot: true,
      includePrivate: false,
      allowPrerelease: true,
      failOnNone: false,
    });
  });

  it.each(['include-root', 'include-private', 'allow-prerelease', 'fail-on-none'])(
    'fails for an invalid boolean in "%s"',
    name => {
      vi.stubEnv(`INPUT_${name.toUpperCase()}`, 'maybe');
      expect(() => parseActionInputs()).toThrow(name);
    },
  );
});

import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';

describe('parseActionInputs', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('parses the inputs', () => {
    vi.stubEnv('INPUT_TAG', 'refs/tags/@scope/name/v1.2.3');
    vi.stubEnv('INPUT_TAG-FORMAT', '{name}/v{version}');
    vi.stubEnv('INPUT_ALLOW-PRERELEASE', 'true');
    expect(parseActionInputs()).toEqual({
      tag: 'refs/tags/@scope/name/v1.2.3',
      tagFormat: '{name}/v{version}',
      allowPrerelease: true,
    });
  });

  it('uses the defaults for empty inputs', () => {
    vi.stubEnv('INPUT_TAG', 'v1.2.3');
    expect(parseActionInputs()).toEqual({ tag: 'v1.2.3', tagFormat: 'v{version}', allowPrerelease: false });
  });

  it('leaves an empty tag to the parser', () => {
    expect(parseActionInputs().tag).toBe('');
  });

  it('rejects an "allow-prerelease" that is not a boolean', () => {
    vi.stubEnv('INPUT_ALLOW-PRERELEASE', 'yes');
    expect(() => parseActionInputs()).toThrow('allow-prerelease');
  });
});

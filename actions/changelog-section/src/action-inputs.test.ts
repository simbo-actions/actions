import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';

describe('parseActionInputs', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the defaults for "file" and "heading-level"', () => {
    vi.stubEnv('INPUT_VERSION', '1.2.3');
    expect(parseActionInputs()).toEqual({ version: '1.2.3', file: 'CHANGELOG.md', headingLevel: 'auto' });
  });

  it('parses all inputs', () => {
    vi.stubEnv('INPUT_VERSION', 'v1.2.3');
    vi.stubEnv('INPUT_FILE', 'packages/a/CHANGELOG.md');
    vi.stubEnv('INPUT_HEADING-LEVEL', '3');
    expect(parseActionInputs()).toEqual({ version: 'v1.2.3', file: 'packages/a/CHANGELOG.md', headingLevel: 3 });
  });

  it.each(['1', '6'])('accepts the heading level %s as a number', level => {
    vi.stubEnv('INPUT_VERSION', '1.2.3');
    vi.stubEnv('INPUT_HEADING-LEVEL', level);
    expect(parseActionInputs().headingLevel).toBe(Number(level));
  });

  it('accepts "auto" in any case', () => {
    vi.stubEnv('INPUT_VERSION', '1.2.3');
    vi.stubEnv('INPUT_HEADING-LEVEL', 'AUTO');
    expect(parseActionInputs().headingLevel).toBe('auto');
  });

  it('requires the version', () => {
    expect(() => parseActionInputs()).toThrow('Input required and not supplied: version');
  });

  it.each(['0', '7', 'two', '2.0'])('rejects the heading level "%s"', level => {
    vi.stubEnv('INPUT_VERSION', '1.2.3');
    vi.stubEnv('INPUT_HEADING-LEVEL', level);
    expect(() => parseActionInputs()).toThrow(
      `Invalid input "heading-level": "${level}" (expected one of: auto, 1, 2, 3, 4, 5, 6; case-insensitive).`,
    );
  });
});

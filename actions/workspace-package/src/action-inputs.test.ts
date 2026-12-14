import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';

/**
 * Sets the inputs of the action.
 *
 * @param inputs - The inputs, by name.
 */
function stubInputs(inputs: Record<string, string>): void {
  for (const [name, value] of Object.entries(inputs)) {
    vi.stubEnv(`INPUT_${name.toUpperCase()}`, value);
  }
}

describe('parseActionInputs', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('parses the inputs', () => {
    stubInputs({
      name: ' @scope/a ',
      slug: 'a',
      dir: 'packages/a/',
      'expect-version': 'v1.2.3-beta.1+sha.5',
      'working-directory': 'sub',
      'include-root': 'true',
    });
    expect(parseActionInputs()).toEqual({
      selectors: { name: '@scope/a', slug: 'a', dir: { kind: 'path', value: 'packages/a', input: 'packages/a/' } },
      expectVersion: '1.2.3-beta.1+sha.5',
      workingDirectory: 'sub',
      includeRoot: true,
    });
  });

  it('uses the defaults and treats empty inputs as not given', () => {
    stubInputs({ name: '', slug: ' ', dir: '', 'expect-version': '' });
    expect(parseActionInputs()).toEqual({
      selectors: { name: undefined, slug: undefined, dir: undefined },
      expectVersion: undefined,
      workingDirectory: '.',
      includeRoot: false,
    });
  });

  it('parses a folder name', () => {
    stubInputs({ dir: 'a' });
    expect(parseActionInputs().selectors.dir).toEqual({ kind: 'folder', value: 'a', input: 'a' });
  });

  it('normalizes a path', () => {
    stubInputs({ dir: './packages//x/../a' });
    expect(parseActionInputs().selectors.dir).toEqual({
      kind: 'path',
      value: 'packages/a',
      input: './packages//x/../a',
    });
  });

  it('rejects a slug with "/"', () => {
    stubInputs({ slug: '@scope/a' });
    expect(() => parseActionInputs()).toThrow(
      'Invalid input "slug": "@scope/a" contains "/"; pass the name without scope, or use "name".',
    );
  });

  it.each(['.', '..'])('rejects "%s" as folder name', input => {
    stubInputs({ dir: input });
    expect(() => parseActionInputs()).toThrow(`Invalid input "dir": "${input}" is no folder name.`);
  });

  it('rejects an absolute path', () => {
    stubInputs({ dir: '/packages/a' });
    expect(() => parseActionInputs()).toThrow('Invalid input "dir": "/packages/a" is absolute');
  });

  it.each(['../a', 'packages/../../a'])('rejects the path "%s" that leaves the root', input => {
    stubInputs({ dir: input });
    expect(() => parseActionInputs()).toThrow(`Invalid input "dir": "${input}" leaves the root.`);
  });

  it.each(['./', 'packages/..'])('rejects the root path "%s"', input => {
    stubInputs({ dir: input });
    expect(() => parseActionInputs()).toThrow(`Invalid input "dir": "${input}" is the root`);
  });

  it.each(['1.2', 'V1.2.3', '=1.2.3', 'vv1.2.3'])('rejects the version "%s"', input => {
    stubInputs({ 'expect-version': input });
    expect(() => parseActionInputs()).toThrow(
      `Invalid input "expect-version": "${input}" is not a SemVer 2.0.0 version like "1.2.3".`,
    );
  });

  it('rejects an "include-root" that is not a boolean', () => {
    stubInputs({ 'include-root': 'yes' });
    expect(() => parseActionInputs()).toThrow('include-root');
  });
});

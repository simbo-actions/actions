import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';

/**
 * Sets an action input as environment variable, like the runner does.
 *
 * @param name - The input name.
 * @param value - The input value.
 */
function setInput(name: string, value: string): void {
  vi.stubEnv(`INPUT_${name.toUpperCase()}`, value);
}

describe('parseActionInputs', () => {
  beforeEach(() => {
    setInput('directory', 'release');
    setInput('name', '@scope/name');
    setInput('version', '1.2.3');
    setInput('archive', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('derives the archive name as "pnpm pack" does', () => {
    setInput('version', '1.2.3+sha.5');
    expect(parseActionInputs()).toEqual({
      directory: 'release',
      name: '@scope/name',
      version: '1.2.3+sha.5',
      archive: 'scope-name-1.2.3.tgz',
      archiveDerived: true,
    });
  });

  it('trims the inputs and takes an explicit archive name', () => {
    setInput('directory', ' out dir ');
    setInput('name', ' name ');
    setInput('version', ' 2.0.0-rc.1 ');
    setInput('archive', ' custom.tgz ');
    expect(parseActionInputs()).toEqual({
      directory: 'out dir',
      name: 'name',
      version: '2.0.0-rc.1',
      archive: 'custom.tgz',
      archiveDerived: false,
    });
  });

  it('rejects an empty directory', () => {
    setInput('directory', ' ');
    expect(() => parseActionInputs()).toThrow(
      'Invalid input "directory": the input is empty. Pass the directory with the archive and its SHA256SUMS.',
    );
  });

  it.each([
    ['name', '@scope/name'],
    ['version', '1.2.3'],
  ])('rejects an empty %s', (name, example) => {
    setInput(name, '');
    expect(() => parseActionInputs()).toThrow(
      `Invalid input "${name}": the input is empty (expected a value like "${example}").`,
    );
  });

  it.each(['@scope/my name', 'foo/bar', '@scope', 'Name', '@scope/name/extra', '.name'])(
    'rejects the package name %j',
    name => {
      setInput('name', name);
      expect(() => parseActionInputs()).toThrow(
        `Invalid input "name": "${name}" is not a package name (expected lowercase letters, digits, ".", "_", and "-", optionally with a scope, like "@scope/name").`,
      );
    },
  );

  it.each(['1.2', '1.2.3 1.2.4', '01.2.3', 'latest'])('rejects the version %j', version => {
    setInput('version', version);
    expect(() => parseActionInputs()).toThrow(
      `Invalid input "version": "${version}" is not a SemVer version (expected a value like "1.2.3").`,
    );
  });

  it.each(['v1.2.3', 'V1.2.3'])('explains the leading "v" of %j', version => {
    setInput('version', version);
    expect(() => parseActionInputs()).toThrow(
      `Invalid input "version": "${version}" is not a SemVer version (expected a value like "1.2.3"). Remove the leading "v", or pass the output "version" of parse-release-tag.`,
    );
  });

  it.each(['dist/name-1.2.3.tgz', 'name-1.2.3.tar.gz', '..', 'my name.tgz', String.raw`a\b.tgz`])(
    'rejects the archive name %j',
    archive => {
      setInput('archive', archive);
      expect(() => parseActionInputs()).toThrow(
        `Invalid input "archive": "${archive}" (expected a file name without directory, ending with ".tgz", like "name-1.2.3.tgz").`,
      );
    },
  );
});

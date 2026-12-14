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
    setInput('token', 'token');
    setInput('tag', 'v1.0.0');
    vi.stubEnv('GITHUB_REPOSITORY', 'owner/repo');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('applies defaults', () => {
    expect(parseActionInputs()).toEqual({
      token: 'token',
      repository: { owner: 'owner', repo: 'repo' },
      tag: 'v1.0.0',
      assetPatterns: [],
      directory: '',
      checksumsFile: '',
      allowPrerelease: false,
      expectedReleaseId: undefined,
      requireImmutable: false,
    });
  });

  it('parses all inputs', () => {
    setInput('repository', 'other/name');
    setInput('tag', ' refs/tags/@scope/name/v1.2.3 ');
    setInput('assets', ' *.tgz \n\nSHA256SUMS\r\n');
    setInput('directory', ' out ');
    setInput('checksums-file', ' SHA256SUMS ');
    setInput('allow-prerelease', 'true');
    setInput('expected-release-id', ' 468275684 ');
    setInput('require-immutable', 'TRUE');

    expect(parseActionInputs()).toEqual({
      token: 'token',
      repository: { owner: 'other', repo: 'name' },
      tag: '@scope/name/v1.2.3',
      assetPatterns: ['*.tgz', 'SHA256SUMS'],
      directory: 'out',
      checksumsFile: 'SHA256SUMS',
      allowPrerelease: true,
      expectedReleaseId: 468_275_684,
      requireImmutable: true,
    });
  });

  it('requires a token', () => {
    setInput('token', '');
    expect(() => parseActionInputs()).toThrow('Input required and not supplied: token');
  });

  it('rejects an empty tag', () => {
    setInput('tag', ' ');
    expect(() => parseActionInputs()).toThrow('Invalid input "tag": the tag is empty.');
  });

  it('rejects a ref that is not a tag', () => {
    setInput('tag', 'refs/heads/main');
    expect(() => parseActionInputs()).toThrow(
      'Invalid input "tag": "refs/heads/main" is not a tag (expected a tag like "v1.2.3").',
    );
  });

  it.each(['v1..0', '-v1', 'refs/tags/', 'v1 0'])('rejects the invalid tag name %j', tag => {
    setInput('tag', tag);
    expect(() => parseActionInputs()).toThrow(/^Invalid input "tag": ".*" is not a valid tag name\.$/);
  });

  it('rejects a checksums file with a directory', () => {
    setInput('checksums-file', 'dist/SHA256SUMS');
    expect(() => parseActionInputs()).toThrow(
      'Invalid input "checksums-file": "dist/SHA256SUMS" (expected the name of an asset, without a directory).',
    );
  });

  it.each(['abc', '0', '-1', '1.5', '99999999999999999999'])('rejects the release ID %j', id => {
    setInput('expected-release-id', id);
    expect(() => parseActionInputs()).toThrow(
      `Invalid input "expected-release-id": "${id}" (expected a release ID like 123456).`,
    );
  });

  it('rejects an invalid boolean', () => {
    setInput('require-immutable', 'maybe');
    expect(() => parseActionInputs()).toThrow('require-immutable');
  });
});

import { parseTag } from '@simbo/release-tag';
import { describe, expect, it } from 'vitest';

import { toOutputs } from './outputs.js';

describe('prerelease-id', () => {
  it.each([
    ['', ''],
    ['beta.1', 'beta'],
    ['rc', 'rc'],
    ['alpha.beta', 'alpha'],
    ['next-2.0', 'next-2'],
    ['0', ''],
    ['1.beta', ''],
    ['0a', '0a'],
  ])('gets "%s" → "%s"', (prerelease, expected) => {
    const tag = prerelease ? `v1.2.3-${prerelease}` : 'v1.2.3';
    expect(toOutputs(parseTag('v{version}', tag, { allowPrerelease: true }))['prerelease-id']).toBe(expected);
  });
});

describe('toOutputs', () => {
  it('sets every part of a scoped tag with prerelease and build metadata', () => {
    const parsed = parseTag('{name}/v{version}', 'refs/tags/@scope/name/v1.2.3-beta.1+sha.5', {
      allowPrerelease: true,
    });
    expect(toOutputs(parsed)).toEqual({
      tag: '@scope/name/v1.2.3-beta.1+sha.5',
      version: '1.2.3-beta.1+sha.5',
      major: '1',
      minor: '2',
      patch: '3',
      prerelease: 'beta.1',
      'prerelease-id': 'beta',
      'is-prerelease': 'true',
      build: 'sha.5',
      name: '@scope/name',
      slug: 'name',
      dir: '',
    });
  });

  it('leaves parts that the tag does not contain empty', () => {
    expect(toOutputs(parseTag('v{version}', 'v10.0.20'))).toEqual({
      tag: 'v10.0.20',
      version: '10.0.20',
      major: '10',
      minor: '0',
      patch: '20',
      prerelease: '',
      'prerelease-id': '',
      'is-prerelease': 'false',
      build: '',
      name: '',
      slug: '',
      dir: '',
    });
  });
});

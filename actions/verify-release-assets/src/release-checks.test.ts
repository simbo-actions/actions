import { afterEach, describe, expect, it, vi } from 'vitest';

import { checkRelease, findChecksumsAsset, noReleaseError, selectAssets } from './release-checks.js';
import type { ParsedActionInputs, Release, ReleaseAsset } from './verify-release-assets.types.js';

const inputs: ParsedActionInputs = {
  token: 'token',
  repository: { owner: 'owner', repo: 'repo' },
  tag: 'v1.2.3',
  assetPatterns: [],
  directory: '',
  checksumsFile: 'SHA256SUMS',
  allowPrerelease: false,
  expectedReleaseId: undefined,
  requireImmutable: false,
};
const release: Release = {
  id: 111,
  tag_name: 'v1.2.3',
  name: 'Release',
  draft: false,
  prerelease: false,
  immutable: true,
  html_url: 'https://release',
};

/**
 * Creates a release asset.
 *
 * @param name - The asset name.
 * @param overrides - Fields to change.
 * @returns The asset.
 */
function asset(name: string, overrides: Partial<ReleaseAsset> = {}): ReleaseAsset {
  return { id: 1, name, size: 10, digest: null, state: 'uploaded', url: `https://api/${name}`, ...overrides };
}

describe('noReleaseError', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('names the tag and the repository', () => {
    expect(noReleaseError(inputs).message).toBe(
      'No published release for the tag "v1.2.3" in owner/repo. Drafts are not read; check that the release is published and the tag is right.',
    );
  });

  it('adds a hint if the workflow runs for a branch', () => {
    vi.stubEnv('GITHUB_REF_TYPE', 'branch');
    vi.stubEnv('GITHUB_REF_NAME', 'main');
    expect(noReleaseError({ ...inputs, tag: 'main' }).message).toContain(
      'The workflow runs for "main", which is not a tag; pass the tag with the input "tag".',
    );
    expect(noReleaseError(inputs).message).not.toContain('The workflow runs for');
  });
});

describe('checkRelease', () => {
  it('accepts a matching release', () => {
    expect(() => {
      checkRelease(release, { ...inputs, expectedReleaseId: 111, requireImmutable: true });
    }).not.toThrow();
  });

  it('rejects another tag', () => {
    expect(() => {
      checkRelease({ ...release, tag_name: 'v1.2.4' }, inputs);
    }).toThrow('The release of "v1.2.3" in owner/repo belongs to the tag "v1.2.4".');
  });

  it('rejects a draft', () => {
    expect(() => {
      checkRelease({ ...release, draft: true }, inputs);
    }).toThrow('is a draft.');
  });

  it('rejects a prerelease unless allowed', () => {
    const prerelease = { ...release, prerelease: true };
    expect(() => {
      checkRelease(prerelease, inputs);
    }).toThrow('The release of "v1.2.3" in owner/repo is a prerelease. Set "allow-prerelease: true" to accept it.');
    expect(() => {
      checkRelease(prerelease, { ...inputs, allowPrerelease: true });
    }).not.toThrow();
  });

  it('rejects another release ID', () => {
    expect(() => {
      checkRelease(release, { ...inputs, expectedReleaseId: 222 });
    }).toThrow(
      'The release of "v1.2.3" in owner/repo has the ID 111, expected 222: it was replaced after the workflow started. Run the workflow for the new release.',
    );
  });

  it('rejects a mutable release if immutability is required', () => {
    const required = { ...inputs, requireImmutable: true };
    expect(() => {
      checkRelease({ ...release, immutable: false }, required);
    }).toThrow('is not immutable.');
    expect(() => {
      checkRelease({ ...release, immutable: undefined }, required);
    }).toThrow('is not immutable.');
    expect(() => {
      checkRelease({ ...release, immutable: false }, inputs);
    }).not.toThrow();
  });
});

describe('selectAssets', () => {
  const assets = [asset('b.tgz'), asset('SHA256SUMS'), asset('a.tgz'), asset('notes.md')];

  it('selects all assets without patterns, sorted by name', () => {
    expect(selectAssets(assets, inputs).map(({ name }) => name)).toEqual(['SHA256SUMS', 'a.tgz', 'b.tgz', 'notes.md']);
  });

  it('selects by name and glob, each asset once', () => {
    const selected = selectAssets(assets, { ...inputs, assetPatterns: ['*.tgz', 'a.tgz'] });
    expect(selected.map(({ name }) => name)).toEqual(['a.tgz', 'b.tgz']);
  });

  it('matches a name with glob characters literally', () => {
    expect(selectAssets([asset('a[1].tgz')], { ...inputs, assetPatterns: ['a[1].tgz'] })).toHaveLength(1);
  });

  it('rejects a release without assets', () => {
    expect(() => selectAssets([], inputs)).toThrow('The release of "v1.2.3" in owner/repo has no assets.');
  });

  it('rejects a pattern without match and lists the assets', () => {
    expect(() => selectAssets(assets, { ...inputs, assetPatterns: ['*.zip'] })).toThrow(
      'No asset of the release of "v1.2.3" in owner/repo matches "*.zip". Assets: b.tgz, SHA256SUMS, a.tgz, notes.md.',
    );
  });

  it('rejects an incomplete asset', () => {
    expect(() => selectAssets([asset('a.tgz', { state: 'starter' })], inputs)).toThrow(
      'The asset "a.tgz" of the release of "v1.2.3" in owner/repo is not completely uploaded (state "starter").',
    );
  });

  it('rejects an asset name that is not a file name', () => {
    expect(() => selectAssets([asset('..')], inputs)).toThrow('The asset name ".." of the release');
  });
});

describe('findChecksumsAsset', () => {
  it('finds the checksums file', () => {
    const checksums = asset('SHA256SUMS');
    expect(findChecksumsAsset([asset('a.tgz'), checksums], inputs)).toBe(checksums);
  });

  it('returns nothing if the check is off', () => {
    expect(findChecksumsAsset([asset('SHA256SUMS')], { ...inputs, checksumsFile: '' })).toBeUndefined();
  });

  it('rejects a missing checksums file', () => {
    expect(() => findChecksumsAsset([asset('a.tgz')], inputs)).toThrow(
      'The release of "v1.2.3" in owner/repo has no asset "SHA256SUMS". Set "checksums-file" to its checksums file, or to an empty string to skip the check.',
    );
  });

  it('rejects a checksums file that is too large', () => {
    expect(() => findChecksumsAsset([asset('SHA256SUMS', { size: 1_048_577 })], inputs)).toThrow(
      'has 1048577 bytes; at most 1048576 bytes are read.',
    );
  });

  it('rejects an incomplete checksums file', () => {
    expect(() => findChecksumsAsset([asset('SHA256SUMS', { state: 'open' })], inputs)).toThrow(
      'is not completely uploaded',
    );
  });
});

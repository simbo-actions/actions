import { warning } from '@actions/core';
import { formatTag, parseTagTemplate } from '@simbo/release-tag';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { findBumps, type FindBumpsOptions } from './find-bumps.js';
import { readBaseVersion } from './read-base-version.js';
import type { FoundPackage } from './version-bumps.types.js';

vi.mock('@actions/core', () => ({ warning: vi.fn() }));
vi.mock('@simbo/release-tag', async importOriginal => {
  const original = await importOriginal<typeof import('@simbo/release-tag')>();
  return { ...original, formatTag: vi.fn(original.formatTag) };
});
vi.mock('./read-base-version.js', () => ({ readBaseVersion: vi.fn() }));

const SHA = 'a'.repeat(40);

/**
 * Builds a workspace package.
 *
 * @param name - The package name.
 * @param version - The version in the working tree.
 * @param fields - Fields to override.
 * @returns The package.
 */
function pkg(name: string, version: string, fields: Partial<FoundPackage> = {}): FoundPackage {
  const dir = name.replace(/^@[^/]+\//, '');
  return {
    name,
    version,
    private: false,
    path: `packages/${dir}`,
    dir,
    absolutePath: `/repo/packages/${dir}`,
    ...fields,
  };
}

/**
 * Sets the versions at the base, by package name.
 *
 * @param versions - The versions; a missing name has no manifest at the base, `null` one without a valid version.
 */
function base(versions: Record<string, string | null>): void {
  vi.mocked(readBaseVersion).mockImplementation(async ({ name }) =>
    name in versions ? { exists: true, version: versions[name] ?? undefined } : { exists: false, version: undefined },
  );
}

/**
 * Builds the options.
 *
 * @param fields - Fields to override.
 * @returns The options.
 */
function options(fields: Partial<Omit<FindBumpsOptions, 'template'>> & { format?: string } = {}): FindBumpsOptions {
  const { format = '{name}/v{version}', ...rest } = fields;
  return { sha: SHA, template: parseTagTemplate(format), includePrivate: true, allowPrerelease: false, ...rest };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('findBumps', () => {
  it('finds the bumped packages and builds their tags', async () => {
    base({ '@scope/a': '1.0.0', b: '1.0.0', c: '2.0.0' });
    const result = await findBumps([pkg('@scope/a', '1.1.0'), pkg('b', '1.0.0'), pkg('c', '3.0.0')], options());
    expect(result).toEqual({
      bumps: [
        {
          name: '@scope/a',
          path: 'packages/a',
          dir: 'a',
          previousVersion: '1.0.0',
          version: '1.1.0',
          prerelease: false,
          prereleaseId: null,
          private: false,
          tag: '@scope/a/v1.1.0',
        },
        {
          name: 'c',
          path: 'packages/c',
          dir: 'c',
          previousVersion: '2.0.0',
          version: '3.0.0',
          prerelease: false,
          prereleaseId: null,
          private: false,
          tag: 'c/v3.0.0',
        },
      ],
      excludedPrivate: [],
    });
    expect(readBaseVersion).toHaveBeenCalledWith(expect.objectContaining({ name: 'b' }), SHA);
  });

  it('counts a new package', async () => {
    base({});
    const { bumps } = await findBumps([pkg('a', '0.1.0')], options());
    expect(bumps).toMatchObject([{ previousVersion: null, version: '0.1.0', tag: 'a/v0.1.0' }]);
    expect(warning).not.toHaveBeenCalled();
  });

  it('counts a package without a valid version at the base as new, with a warning', async () => {
    base({ a: null });
    const { bumps } = await findBumps([pkg('a', '1.0.0')], options());
    expect(bumps).toMatchObject([{ previousVersion: null, version: '1.0.0' }]);
    expect(warning).toHaveBeenCalledWith(`a in packages/a has no valid version at ${SHA}; it counts as new.`, {
      title: 'No Previous Version',
    });
  });

  it('reads the base versions in batches and keeps the order', async () => {
    base({});
    const names = Array.from({ length: 20 }, (_, index) => `p${String(index).padStart(2, '0')}`);
    const { bumps } = await findBumps(
      names.map(name => pkg(name, '1.0.0')),
      options(),
    );
    expect(bumps.map(({ name }) => name)).toEqual(names);
    expect(readBaseVersion).toHaveBeenCalledTimes(names.length);
  });

  it('builds tags with every placeholder', async () => {
    base({});
    const packages = [pkg('@scope/a', '1.0.0')];
    expect((await findBumps(packages, options({ format: '{dir}/v{version}' }))).bumps[0]?.tag).toBe('a/v1.0.0');
    expect((await findBumps(packages, options({ format: '{slug}@{version}' }))).bumps[0]?.tag).toBe('a@1.0.0');
    expect((await findBumps(packages, options({ format: 'v{version}' }))).bumps[0]?.tag).toBe('v1.0.0');
  });

  it('builds the tag of the root package without a folder name', async () => {
    base({});
    const root = pkg('root', '1.0.0', { path: '.', dir: undefined });
    expect((await findBumps([root], options({ format: 'v{version}' }))).bumps).toMatchObject([
      { path: '.', dir: '', tag: 'v1.0.0' },
    ]);
  });

  it('fails for {dir} and the root package', async () => {
    base({});
    const root = pkg('root', '1.0.0', { path: '.', dir: undefined });
    await expect(findBumps([root], options({ format: '{dir}/v{version}' }))).rejects.toThrow(
      'Cannot build the tag for root in . with "{dir}/v{version}": The tag needs a value for "{dir}".',
    );
  });

  it('fails for a folder name that is not allowed in tags', async () => {
    base({});
    await expect(
      findBumps([pkg('a', '1.0.0', { dir: 'A B' })], options({ format: '{dir}/v{version}' })),
    ).rejects.toThrow('Cannot build the tag for a in packages/a with "{dir}/v{version}":');
  });

  it('does not count a change of build metadata', async () => {
    base({ a: '1.0.0' });
    expect((await findBumps([pkg('a', '1.0.0+sha.5')], options())).bumps).toEqual([]);
  });

  it('counts a release after a prerelease', async () => {
    base({ a: '2.0.0-rc.1' });
    expect((await findBumps([pkg('a', '2.0.0')], options())).bumps).toMatchObject([{ previousVersion: '2.0.0-rc.1' }]);
  });

  it('fails if a version went down', async () => {
    base({ a: '1.2.0' });
    await expect(findBumps([pkg('a', '1.1.0')], options())).rejects.toThrow(
      'a in packages/a went from 1.2.0 down to 1.1.0. Release tools do not lower versions; check the bump.',
    );
  });

  it('fails for an invalid version in the working tree', async () => {
    base({});
    await expect(findBumps([pkg('a', 'latest')], options())).rejects.toThrow(
      'a in packages/a has the version "latest", which is not a SemVer version.',
    );
  });

  it('counts private packages by default', async () => {
    base({});
    expect((await findBumps([pkg('a', '1.0.0', { private: true })], options())).bumps).toMatchObject([
      { private: true },
    ]);
  });

  it('leaves out private packages if they do not count, without checking them', async () => {
    base({ b: '1.0.0', c: '2.0.0', d: null });
    const result = await findBumps(
      [
        pkg('a', '1.0.0', { private: true }),
        pkg('b', '1.0.0', { private: true }),
        pkg('c', '1.0.0', { private: true }),
        pkg('d', '2.0.0-beta.1', { private: true }),
      ],
      options({ includePrivate: false }),
    );
    expect(result).toEqual({ bumps: [], excludedPrivate: ['a', 'd'] });
    expect(warning).not.toHaveBeenCalled();
  });

  it('does not fail for an invalid private package that does not count', async () => {
    base({ b: '1.0.0' });
    vi.mocked(readBaseVersion).mockRejectedValueOnce(new Error('broken manifest'));
    const result = await findBumps(
      [pkg('a', '1.0.0', { private: true }), pkg('b', '1.0', { private: true })],
      options({ includePrivate: false }),
    );
    expect(result).toEqual({ bumps: [], excludedPrivate: [] });
  });

  it('fails for a prerelease unless allowed', async () => {
    base({ a: '1.0.0' });
    await expect(findBumps([pkg('a', '2.0.0-beta.1')], options())).rejects.toThrow(
      'a was bumped to the prerelease 2.0.0-beta.1. Set "allow-prerelease: true" to release prereleases.',
    );
    expect((await findBumps([pkg('a', '2.0.0-beta.1')], options({ allowPrerelease: true }))).bumps).toMatchObject([
      { prerelease: true, prereleaseId: 'beta', tag: 'a/v2.0.0-beta.1' },
    ]);
  });

  it('has no prerelease ID for a numeric prerelease', async () => {
    base({ a: '1.0.0' });
    expect((await findBumps([pkg('a', '1.0.1-0')], options({ allowPrerelease: true }))).bumps).toMatchObject([
      { prerelease: true, prereleaseId: null },
    ]);
  });

  it('fails for a duplicate tag with a hint for a template without a package', async () => {
    base({});
    await expect(findBumps([pkg('a', '1.0.0'), pkg('b', '1.0.0')], options({ format: 'v{version}' }))).rejects.toThrow(
      'The tag "v1.0.0" would be created for a and b. Use a template with a package placeholder, for example "{name}/v{version}".',
    );
  });

  it('fails for a duplicate tag without a hint for a template with a package', async () => {
    base({});
    await expect(
      findBumps([pkg('@one/a', '1.0.0'), pkg('@two/a', '1.0.0')], options({ format: '{slug}/v{version}' })),
    ).rejects.toThrow(/^The tag "a\/v1\.0\.0" would be created for @one\/a and @two\/a\.$/);
  });

  it('passes on unexpected errors while building a tag', async () => {
    base({});
    vi.mocked(formatTag).mockImplementationOnce(() => {
      throw new TypeError('unexpected');
    });
    await expect(findBumps([pkg('a', '1.0.0')], options())).rejects.toThrow(new TypeError('unexpected'));
  });
});

import { createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readBaseVersion } from './read-base-version.js';
import type { FoundPackage } from './version-bumps.types.js';

let repo: GitFixture;

/**
 * Builds the package in the folder `pkg` of the repository.
 *
 * @returns The package.
 */
function pkg(): FoundPackage {
  return { name: 'a', version: '2.0.0', private: false, path: 'pkg', dir: 'pkg', absolutePath: `${repo.dir}/pkg` };
}

/**
 * Commits a manifest and returns the commit.
 *
 * @param content - The content of `pkg/package.json`.
 * @returns The commit.
 */
async function commitManifest(content: string): Promise<string> {
  return repo.commit('manifest', { 'pkg/package.json': content });
}

beforeEach(async () => {
  repo = await createGitFixture({ files: { 'pkg/README.md': '# a\n' } });
  for (const [name, value] of Object.entries(repo.env)) {
    vi.stubEnv(name, value);
  }
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await repo.cleanup();
});

describe('readBaseVersion', () => {
  it('reads the version at the commit, not in the working tree', async () => {
    const sha = await commitManifest('{ "name": "a", "version": "1.2.3" }');
    await repo.write('pkg/package.json', '{ "name": "a", "version": "2.0.0" }');
    expect(await readBaseVersion(pkg(), sha)).toEqual({ exists: true, version: '1.2.3' });
  });

  it('reads a manifest with a byte order mark', async () => {
    const sha = await commitManifest('\u{FEFF}{ "name": "a", "version": "1.2.3" }');
    expect(await readBaseVersion(pkg(), sha)).toEqual({ exists: true, version: '1.2.3' });
  });

  it('reports a manifest that is missing at the commit', async () => {
    const sha = await repo.git(['rev-parse', 'HEAD']);
    expect(await readBaseVersion(pkg(), sha)).toEqual({ exists: false, version: undefined });
  });

  it.each([
    ['without a version', '{ "name": "a" }'],
    ['with an invalid version', '{ "name": "a", "version": "1.2" }'],
    ['with a version that is no string', '{ "name": "a", "version": 1 }'],
    ['that is no object', 'null'],
  ])('reports no version for a manifest %s', async (_, content) => {
    const sha = await commitManifest(content);
    expect(await readBaseVersion(pkg(), sha)).toEqual({ exists: true, version: undefined });
  });

  it('fails for a manifest that is not JSON', async () => {
    const sha = await commitManifest('{ "name": ');
    await expect(readBaseVersion(pkg(), sha)).rejects.toThrow(`pkg/package.json at ${sha} is not valid JSON:`);
  });
});

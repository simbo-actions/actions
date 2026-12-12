import { chmod, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getuid } from 'node:process';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { findAssets } from './find-assets.js';

describe('findAssets', () => {
  let directory: string;

  beforeEach(async () => {
    // Assets are returned with symbolic links resolved, such as /var on macOS.
    directory = await realpath(await mkdtemp(`${tmpdir()}/staged-release-assets-`));
    vi.stubEnv('GITHUB_WORKSPACE', directory);
    await mkdir(join(directory, 'dist', 'sub'), { recursive: true });
    await writeFile(join(directory, 'dist', 'action-v1.0.0.tar.gz'), 'archive');
    await writeFile(join(directory, 'dist', 'sub', 'other.zip'), 'zip');
    await writeFile(join(directory, 'SHA256SUMS'), 'sums');
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  });

  it('returns nothing without patterns', async () => {
    expect(await findAssets([], directory)).toEqual([]);
  });

  it('resolves paths and glob patterns, sorted by name', async () => {
    expect(await findAssets(['dist/**/*', 'SHA256SUMS'], directory)).toEqual([
      { path: join(directory, 'dist', 'action-v1.0.0.tar.gz'), name: 'action-v1.0.0.tar.gz', size: 7 },
      { path: join(directory, 'dist', 'sub', 'other.zip'), name: 'other.zip', size: 3 },
      { path: join(directory, 'SHA256SUMS'), name: 'SHA256SUMS', size: 4 },
    ]);
  });

  it('accepts the same file from several patterns', async () => {
    expect(await findAssets(['SHA256SUMS', '*SUMS'], directory)).toHaveLength(1);
  });

  it('accepts files in the temporary directory of the runner', async () => {
    vi.stubEnv('GITHUB_WORKSPACE', join(directory, 'dist'));
    vi.stubEnv('RUNNER_TEMP', directory);
    expect(await findAssets(['SHA256SUMS'], directory)).toHaveLength(1);
  });

  it('ignores a temporary directory that does not exist', async () => {
    vi.stubEnv('RUNNER_TEMP', join(directory, 'missing'));
    expect(await findAssets(['SHA256SUMS'], directory)).toHaveLength(1);
  });

  it('fails for files outside of the workspace', async () => {
    vi.stubEnv('GITHUB_WORKSPACE', join(directory, 'dist'));
    await expect(findAssets(['SHA256SUMS'], directory)).rejects.toThrow(
      `Assets must be inside of the workspace or the temporary directory of the runner: ${join(directory, 'SHA256SUMS')}`,
    );
  });

  it.skipIf(getuid?.() === 0)('fails for a file that cannot be read instead of skipping it', async () => {
    const locked = join(directory, 'locked');
    await mkdir(locked);
    await writeFile(join(locked, 'a.txt'), 'a');
    // Without the search permission, the directory lists its files, but they cannot be stat'ed.
    await chmod(locked, 0o444);
    try {
      await expect(findAssets(['locked/*'], directory)).rejects.toThrow('EACCES');
    } finally {
      await chmod(locked, 0o755);
    }
  });

  it('fails if a pattern matches no file', async () => {
    await expect(findAssets(['missing/*'], directory)).rejects.toThrow('No file found for asset pattern "missing/*"');
    await expect(findAssets(['dist'], directory)).rejects.toThrow('No file found for asset pattern "dist"');
  });

  it('returns the path with linked directories resolved', async () => {
    await symlink(join(directory, 'dist'), join(directory, 'linked'));
    expect(await findAssets(['linked/action-v1.0.0.tar.gz'], directory)).toEqual([
      { path: join(directory, 'dist', 'action-v1.0.0.tar.gz'), name: 'action-v1.0.0.tar.gz', size: 7 },
    ]);
  });

  it('fails for files outside of the workspace through a linked directory', async () => {
    const outside = await realpath(await mkdtemp(`${tmpdir()}/staged-release-outside-`));
    await writeFile(join(outside, 'secret'), 'secret');
    await symlink(outside, join(directory, 'linked'));
    try {
      await expect(findAssets(['linked/secret'], directory)).rejects.toThrow(
        `Assets must be inside of the workspace or the temporary directory of the runner: ${join(directory, 'linked', 'secret')}`,
      );
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('fails for a symbolic link', async () => {
    await symlink(join(directory, 'SHA256SUMS'), join(directory, 'dist', 'link'));
    await expect(findAssets(['dist/*'], directory)).rejects.toThrow('Symbolic links are not uploaded as assets');
  });

  it('fails for two files with the same name', async () => {
    await writeFile(join(directory, 'dist', 'SHA256SUMS'), 'other');
    await expect(findAssets(['SHA256SUMS', 'dist/SHA256SUMS'], directory)).rejects.toThrow(
      'Two assets have the same name "SHA256SUMS"',
    );
  });
});

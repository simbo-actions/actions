import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveArchiveDirectory } from './archive-directory.js';

describe('resolveArchiveDirectory', () => {
  let root: string;
  let workspace: string;
  let temporary: string;

  beforeEach(async () => {
    const created = await mkdtemp(join(tmpdir(), 'verify-package-archive-directory-'));
    root = await realpath(created);
    workspace = join(root, 'workspace');
    temporary = join(root, 'temp');
    await mkdir(workspace);
    await mkdir(temporary);
    vi.stubEnv('GITHUB_WORKSPACE', workspace);
    vi.stubEnv('RUNNER_TEMP', temporary);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(root, { recursive: true, force: true });
  });

  it('resolves a directory inside the workspace', async () => {
    await mkdir(join(workspace, 'release'));
    expect(await resolveArchiveDirectory(join(workspace, 'release'))).toBe(join(workspace, 'release'));
  });

  it('accepts the temporary directory of the runner itself', async () => {
    expect(await resolveArchiveDirectory(temporary)).toBe(temporary);
  });

  it('resolves a link to a directory inside', async () => {
    await mkdir(join(temporary, 'downloads'));
    await symlink(join(temporary, 'downloads'), join(workspace, 'link'));
    expect(await resolveArchiveDirectory(join(workspace, 'link'))).toBe(join(temporary, 'downloads'));
  });

  it('rejects a link to a directory outside', async () => {
    await mkdir(join(root, 'outside'));
    await symlink(join(root, 'outside'), join(workspace, 'link'));
    await expect(resolveArchiveDirectory(join(workspace, 'link'))).rejects.toThrow(
      `Invalid input "directory": "${join(workspace, 'link')}" is outside of the workspace and the temporary directory of the runner.`,
    );
  });

  it('rejects a missing directory', async () => {
    await expect(resolveArchiveDirectory(join(workspace, 'missing'))).rejects.toThrow(
      `Invalid input "directory": "${join(workspace, 'missing')}" does not exist.`,
    );
  });

  it('rejects a file', async () => {
    await writeFile(join(workspace, 'file.tgz'), '');
    await expect(resolveArchiveDirectory(join(workspace, 'file.tgz'))).rejects.toThrow(
      `Invalid input "directory": "${join(workspace, 'file.tgz')}" is not a directory.`,
    );
  });
});

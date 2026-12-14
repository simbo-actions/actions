import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareDirectory } from './target-directory.js';

describe('prepareDirectory', () => {
  let root: string;
  let workspace: string;
  let temporary: string;

  beforeEach(async () => {
    root = await realpath(await mkdtemp(`${tmpdir()}/verify-release-assets-test-`));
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

  it('creates a new directory in the temporary directory of the runner', async () => {
    const directory = await prepareDirectory('');
    expect(dirname(directory.path)).toBe(temporary);
    expect(directory.created).toBe(directory.path);
    expect((await stat(directory.path)).isDirectory()).toBe(true);
  });

  it.each([undefined, ''])('uses the temporary directory of the system for RUNNER_TEMP %j', async value => {
    vi.stubEnv('RUNNER_TEMP', value);
    const directory = await prepareDirectory('');
    const systemTemporary = await realpath(tmpdir());
    expect(directory.path.startsWith(systemTemporary)).toBe(true);
    await rm(directory.path, { recursive: true });
  });

  it('uses an existing directory in the workspace', async () => {
    await mkdir(join(workspace, 'out'));
    expect(await prepareDirectory(join(workspace, 'out'))).toEqual({
      path: join(workspace, 'out'),
      created: undefined,
    });
  });

  it('accepts the workspace itself', async () => {
    expect(await prepareDirectory(workspace)).toEqual({ path: workspace, created: undefined });
  });

  it('creates a missing directory below an allowed parent', async () => {
    const directory = await prepareDirectory(join(workspace, 'a', 'b'));
    expect(directory).toEqual({ path: join(workspace, 'a', 'b'), created: join(workspace, 'a') });
    expect((await stat(directory.path)).isDirectory()).toBe(true);
  });

  it('creates a missing directory below a linked parent at the resolved path', async () => {
    await mkdir(join(workspace, 'real'));
    await symlink(join(workspace, 'real'), join(workspace, 'link'));
    const directory = await prepareDirectory(join(workspace, 'link', 'out'));
    expect(directory.path).toBe(join(workspace, 'real', 'out'));
  });

  it('rejects a directory outside', async () => {
    await mkdir(join(root, 'outside'));
    await expect(prepareDirectory(join(root, 'outside'))).rejects.toThrow(
      `Invalid input "directory": "${join(root, 'outside')}" is outside of the workspace and the temporary directory of the runner.`,
    );
  });

  it('rejects a missing directory outside', async () => {
    await expect(prepareDirectory(join(root, 'outside', 'new'))).rejects.toThrow('is outside of the workspace');
  });

  it('rejects a directory reached through a link to the outside', async () => {
    await mkdir(join(root, 'outside'));
    await symlink(join(root, 'outside'), join(workspace, 'escape'));
    await expect(prepareDirectory(join(workspace, 'escape', 'new'))).rejects.toThrow('is outside of the workspace');
  });

  it('rejects a symbolic link', async () => {
    await mkdir(join(workspace, 'real'));
    await symlink(join(workspace, 'real'), join(workspace, 'link'));
    await expect(prepareDirectory(join(workspace, 'link'))).rejects.toThrow('is a symbolic link.');
  });

  it('rejects a file', async () => {
    await writeFile(join(workspace, 'file'), 'x');
    await expect(prepareDirectory(join(workspace, 'file'))).rejects.toThrow('is not a directory.');
  });

  it('rejects a missing directory below a file', async () => {
    await writeFile(join(workspace, 'file'), 'x');
    await expect(prepareDirectory(join(workspace, 'file', 'out'))).rejects.toThrow(
      `cannot be created, because "${join(workspace, 'file')}" is not a directory.`,
    );
  });
});

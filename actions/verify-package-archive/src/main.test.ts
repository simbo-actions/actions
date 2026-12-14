import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';

import { info, setOutput } from '@actions/core';
import { ChecksumMismatchError, WorkspaceRangeError } from '@simbo/package-archive';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { main } from './main.js';
import { writeSummary } from './summary.js';

vi.mock('@actions/core', async importOriginal => ({
  ...(await importOriginal<typeof import('@actions/core')>()),
  info: vi.fn(),
  setOutput: vi.fn(),
}));
vi.mock('./summary.js', () => ({ writeSummary: vi.fn() }));

const run = promisify(execFile);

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

/**
 * Gets the outputs that were set.
 *
 * @returns The outputs, by name.
 */
function outputs(): Record<string, unknown> {
  return Object.fromEntries(vi.mocked(setOutput).mock.calls);
}

/**
 * Packs a manifest into an archive like `pnpm pack`, and writes SHA256SUMS
 * for it.
 *
 * @param directory - The directory for the archive.
 * @param archive - The file name of the archive.
 * @param manifest - The content of `package/package.json`.
 * @returns The SHA-256 digest of the archive.
 */
async function pack(directory: string, archive: string, manifest: Record<string, unknown>): Promise<string> {
  const source = await mkdtemp(join(tmpdir(), 'verify-package-archive-source-'));
  try {
    await mkdir(join(source, 'package'));
    await writeFile(join(source, 'package', 'package.json'), JSON.stringify(manifest));
    await run('tar', ['-czf', join(directory, archive), '-C', source, 'package']);
  } finally {
    await rm(source, { recursive: true, force: true });
  }
  const digest = createHash('sha256')
    .update(await readFile(join(directory, archive)))
    .digest('hex');
  await writeFile(join(directory, 'SHA256SUMS'), `${digest}  ${archive}\n`);
  return digest;
}

/**
 * Waits for a promise that must reject.
 *
 * @param promise - The promise.
 * @returns The rejection reason.
 */
async function rejection(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error as Error;
  }
  throw new Error('Expected a rejection.');
}

describe('main', () => {
  let workspace: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    const created = await mkdtemp(join(tmpdir(), 'verify-package-archive-test-'));
    workspace = await realpath(created);
    vi.stubEnv('GITHUB_WORKSPACE', workspace);
    vi.stubEnv('RUNNER_TEMP', '');
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await rm(workspace, { recursive: true, force: true });
  });

  it('resolves a relative directory against the working directory', async () => {
    await mkdir(join(workspace, 'release'));
    await pack(join(workspace, 'release'), 'name-1.2.3.tgz', { name: 'name', version: '1.2.3' });
    vi.spyOn(process, 'cwd').mockReturnValue(workspace);
    stubInputs({ directory: 'release', name: 'name', version: '1.2.3', archive: '' });
    await main();
    expect(outputs()).toMatchObject({ archive: join(workspace, 'release', 'name-1.2.3.tgz') });
  });

  it('verifies a scoped package and sets every output', async () => {
    const digest = await pack(workspace, 'scope-name-1.2.3.tgz', { name: '@scope/name', version: '1.2.3' });
    stubInputs({ directory: workspace, name: '@scope/name', version: '1.2.3+sha.5', archive: '' });
    await main();
    const expected = {
      archive: join(workspace, 'scope-name-1.2.3.tgz'),
      digest,
      private: 'false',
      name: '@scope/name',
      version: '1.2.3',
    };
    expect(outputs()).toEqual(expected);
    expect(info).toHaveBeenCalledWith(`Verified @scope/name 1.2.3 in ${expected.archive}: sha256 ${digest}`);
    expect(writeSummary).toHaveBeenCalledWith(expected);
  });

  it('outputs a private package and accepts an explicit archive name', async () => {
    await mkdir(join(workspace, 'release'));
    await pack(join(workspace, 'release'), 'custom.tgz', { name: 'name', version: '2.0.0', private: true });
    stubInputs({ directory: join(workspace, 'release'), name: 'name', version: '2.0.0', archive: 'custom.tgz' });
    await main();
    expect(outputs()).toMatchObject({ archive: join(workspace, 'release', 'custom.tgz'), private: 'true' });
  });

  it('names the inputs to check for another archive name', async () => {
    await pack(workspace, 'name-1.2.4.tgz', { name: 'name', version: '1.2.4' });
    stubInputs({ directory: workspace, name: 'name', version: '1.2.3', archive: '' });
    await expect(main()).rejects.toThrow(
      `${join(workspace, 'SHA256SUMS')} lists "name-1.2.4.tgz", expected "name-1.2.3.tgz". The name is derived from the inputs "name" and "version"`,
    );
    expect(setOutput).not.toHaveBeenCalled();
    expect(writeSummary).not.toHaveBeenCalled();
  });

  it('names the input to check for another version in the archive', async () => {
    await pack(workspace, 'name-1.2.3.tgz', { name: 'name', version: '1.2.4' });
    stubInputs({ directory: workspace, name: 'name', version: '1.2.3', archive: '' });
    await expect(main()).rejects.toThrow(
      `The archive ${join(workspace, 'name-1.2.3.tgz')} has the version "1.2.4", expected "1.2.3". Check the input "version". Build metadata, such as "+sha.5", is ignored.`,
    );
  });

  it('fails for a changed archive, with the error of the library as cause', async () => {
    await pack(workspace, 'name-1.2.3.tgz', { name: 'name', version: '1.2.3' });
    await writeFile(join(workspace, 'name-1.2.3.tgz'), 'changed');
    stubInputs({ directory: workspace, name: 'name', version: '1.2.3', archive: '' });
    const error = await rejection(main());
    expect(error.message).toMatch(
      /^The archive .+ does not match SHA256SUMS: expected [\da-f]{64}, got [\da-f]{64}\./u,
    );
    expect(error.cause).toBeInstanceOf(ChecksumMismatchError);
  });

  it('fails for a workspace range', async () => {
    await pack(workspace, 'name-1.2.3.tgz', {
      name: 'name',
      version: '1.2.3',
      dependencies: { other: 'workspace:^' },
    });
    stubInputs({ directory: workspace, name: 'name', version: '1.2.3', archive: '' });
    const error = await rejection(main());
    expect(error.message).toBe(
      `The archive ${join(workspace, 'name-1.2.3.tgz')} has the range "workspace:^" for "other" in "dependencies", which resolves only inside its monorepo. Pack it with "pnpm pack", which replaces "workspace:" ranges.`,
    );
    expect(error.cause).toBeInstanceOf(WorkspaceRangeError);
  });

  it('fails for a directory outside of the runner directories before reading it', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'verify-package-archive-outside-'));
    try {
      stubInputs({ directory: outside, name: 'name', version: '1.2.3', archive: '' });
      await expect(main()).rejects.toThrow(
        `Invalid input "directory": "${outside}" is outside of the workspace and the temporary directory of the runner.`,
      );
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });
});

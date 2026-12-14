import { join } from 'node:path';

import { info, setOutput, warning } from '@actions/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createWorkspace, monorepoFiles, type Workspace } from '../tests/fixtures.js';

import { main } from './main.js';
import { writeFailureSummary, writeSummary } from './summary.js';

vi.mock('@actions/core', async importOriginal => ({
  ...(await importOriginal<typeof import('@actions/core')>()),
  info: vi.fn(),
  setOutput: vi.fn(),
  warning: vi.fn(),
}));
vi.mock('./summary.js', () => ({ writeSummary: vi.fn(), writeFailureSummary: vi.fn() }));

let workspace: Workspace;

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

beforeEach(async () => {
  vi.clearAllMocks();
  workspace = await createWorkspace({
    ...monorepoFiles({
      'packages/a': { name: '@scope/a', version: '1.2.3' },
      'packages/b': { name: 'b', private: true },
    }),
    'packages/a/CHANGELOG.md': '# @scope/a\n',
  });
  vi.stubEnv('GITHUB_WORKSPACE', workspace.dir);
  vi.stubEnv('RUNNER_TEMP', '');
  vi.stubEnv('INPUT_WORKING-DIRECTORY', workspace.dir);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await workspace.cleanup();
});

describe('main', () => {
  it('finds a package by dir, checks its version, and sets every output', async () => {
    stubInputs({ dir: 'a', 'expect-version': 'v1.2.3' });
    await main();
    const { dir } = workspace;
    expect(outputs()).toEqual({
      name: '@scope/a',
      slug: 'a',
      dir: 'a',
      path: 'packages/a',
      version: '1.2.3',
      private: 'false',
      manifest: join(dir, 'packages/a/package.json'),
      changelog: join(dir, 'packages/a/CHANGELOG.md'),
      'has-changelog': 'true',
      root: dir,
      monorepo: 'true',
      'package-json': '{"name":"@scope/a","version":"1.2.3"}',
    });
    expect(info).toHaveBeenCalledWith('Found @scope/a 1.2.3 in packages/a.');
    expect(writeSummary).toHaveBeenCalledWith(
      expect.objectContaining({ name: '@scope/a', hasChangelog: true }),
      '1.2.3',
    );
    expect(writeFailureSummary).not.toHaveBeenCalled();
  });

  it('finds a package without version and changelog', async () => {
    stubInputs({ name: 'b' });
    await main();
    expect(outputs()).toMatchObject({ name: 'b', version: '', private: 'true', 'has-changelog': 'false' });
    expect(info).toHaveBeenCalledWith('Found b (no version) in packages/b.');
  });

  it('finds the root package with include-root', async () => {
    stubInputs({ name: 'root', 'include-root': 'true' });
    await main();
    expect(outputs()).toMatchObject({ name: 'root', dir: '', path: '.' });
  });

  it('fails for another version and reports it in the summary', async () => {
    stubInputs({ name: '@scope/a', 'expect-version': '1.2.4' });
    await expect(main()).rejects.toThrow('has the version "1.2.3", not "1.2.4"');
    expect(writeFailureSummary).toHaveBeenCalledWith(expect.stringContaining('not "1.2.4"'));
    expect(setOutput).not.toHaveBeenCalled();
    expect(writeSummary).not.toHaveBeenCalled();
  });

  it('reports an invalid input in the summary', async () => {
    stubInputs({ slug: '@scope/a' });
    await expect(main()).rejects.toThrow('Invalid input "slug"');
    expect(writeFailureSummary).toHaveBeenCalledWith(expect.stringContaining('Invalid input "slug"'));
  });

  it('keeps the error if the failure summary cannot be written', async () => {
    vi.mocked(writeFailureSummary).mockRejectedValueOnce(new Error('disk full'));
    stubInputs({ name: 'missing' });
    await expect(main()).rejects.toThrow('No package matches name "missing".');
    expect(warning).toHaveBeenCalledWith('Cannot write the job summary: disk full');
  });

  it('reports a failure summary error that is no Error', async () => {
    vi.mocked(writeFailureSummary).mockRejectedValueOnce('text');
    stubInputs({ name: 'missing' });
    await expect(main()).rejects.toThrow();
    expect(warning).toHaveBeenCalledWith('Cannot write the job summary: text');
  });

  it('warns about workspaces read as a single package', async () => {
    const npm = await createWorkspace({
      'package.json': { name: 'npm-root', version: '1.0.0', workspaces: ['packages/*'] },
      'packages/a/package.json': { name: 'a' },
    });
    vi.stubEnv('GITHUB_WORKSPACE', npm.dir);
    stubInputs({ 'working-directory': npm.dir });
    try {
      await main();
    } finally {
      await npm.cleanup();
    }
    expect(outputs()).toMatchObject({ name: 'npm-root', monorepo: 'false' });
    expect(warning).toHaveBeenCalledWith(expect.stringMatching(/has "workspaces", but no lockfile/));
  });

  it('does not warn for a monorepo', async () => {
    stubInputs({ name: 'b' });
    await main();
    expect(warning).not.toHaveBeenCalled();
  });
});

import { info, setOutput, warning } from '@actions/core';
import { createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { parseTagTemplate } from '@simbo/release-tag';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { monorepoFiles, packageFiles } from '../tests/fixtures.js';

import { parseActionInputs } from './action-inputs.js';
import { main } from './main.js';
import { writeFailureSummary, writeSummary } from './summary.js';
import type { ParsedActionInputs } from './version-bumps.types.js';

vi.mock('@actions/core', () => ({ info: vi.fn(), setOutput: vi.fn(), warning: vi.fn() }));
vi.mock('@simbo/release-tag', async importOriginal => {
  const original = await importOriginal<typeof import('@simbo/release-tag')>();
  return { ...original, parseTagTemplate: vi.fn(original.parseTagTemplate) };
});
vi.mock('./action-inputs.js', () => ({ parseActionInputs: vi.fn() }));
vi.mock('./summary.js', () => ({ writeFailureSummary: vi.fn(), writeSummary: vi.fn() }));

let repo: GitFixture;

/**
 * Returns the outputs of the last run, by name.
 *
 * @returns The outputs.
 */
function outputs(): Record<string, string> {
  return Object.fromEntries(vi.mocked(setOutput).mock.calls.map(([name, value]) => [name, String(value)]));
}

/**
 * Sets the inputs of the run.
 *
 * @param overrides - Inputs to override.
 */
function inputs(overrides: Partial<ParsedActionInputs> = {}): void {
  vi.mocked(parseActionInputs).mockReturnValue({
    base: 'HEAD',
    tagFormat: '{name}/v{version}',
    workingDirectory: repo.dir,
    includeRoot: false,
    includePrivate: true,
    allowPrerelease: false,
    failOnNone: true,
    ...overrides,
  });
}

beforeEach(async () => {
  vi.clearAllMocks();
  repo = await createGitFixture({
    files: monorepoFiles({
      'packages/a': { name: '@scope/a', version: '1.0.0' },
      'packages/b': { name: 'b', version: '1.0.0', private: true },
    }),
  });
  for (const [name, value] of Object.entries(repo.env)) {
    vi.stubEnv(name, value);
  }
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await repo.cleanup();
});

describe('main', () => {
  it('reports a bump in the working tree and a new package', async () => {
    await repo.write(
      'packages/a/package.json',
      packageFiles('.', { name: '@scope/a', version: '1.1.0' })['package.json'],
    );
    const newPackage = packageFiles('packages/c', { name: 'c', version: '0.1.0' });
    for (const [path, content] of Object.entries(newPackage)) {
      await repo.write(path, content);
    }
    const sha = await repo.git(['rev-parse', 'HEAD']);
    inputs();
    await main();
    expect(outputs()).toEqual({
      packages: JSON.stringify([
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
          previousVersion: null,
          version: '0.1.0',
          prerelease: false,
          prereleaseId: null,
          private: false,
          tag: 'c/v0.1.0',
        },
      ]),
      tags: '@scope/a/v1.1.0 c/v0.1.0',
      count: '2',
      'base-sha': sha,
    });
    expect(info).toHaveBeenCalledWith(`2 packages bumped since "HEAD" (${sha.slice(0, 7)}).`);
    expect(writeSummary).toHaveBeenCalledWith(
      { bumps: expect.any(Array) as unknown, excludedPrivate: [] },
      { base: 'HEAD', sha, failOnNone: true },
    );
  });

  it('reports a committed bump against the commit before', async () => {
    await repo.commit('bump', packageFiles('packages/b', { name: 'b', version: '2.0.0', private: true }));
    inputs({ base: 'HEAD~1' });
    await main();
    expect(outputs()).toMatchObject({ tags: 'b/v2.0.0', count: '1' });
  });

  it('counts the root package with "include-root"', async () => {
    await repo.write(
      'package.json',
      packageFiles('.', { name: 'root', version: '1.0.0', private: true })['package.json'],
    );
    inputs({ includeRoot: true, tagFormat: 'v{version}' });
    await main();
    expect(outputs()).toMatchObject({ tags: 'v1.0.0', count: '1' });
  });

  it('reports no bump without failing', async () => {
    inputs({ failOnNone: false });
    await main();
    expect(outputs()).toMatchObject({ packages: '[]', tags: '', count: '0' });
  });

  it('fails without a bump', async () => {
    const sha = await repo.git(['rev-parse', 'HEAD']);
    inputs();
    await expect(main()).rejects.toThrow(
      `No package has a different version than "HEAD" (${sha.slice(0, 7)}). Bump the versions first`,
    );
    expect(outputs()).toMatchObject({ count: '0' });
    expect(writeSummary).toHaveBeenCalled();
    expect(writeFailureSummary).not.toHaveBeenCalled();
  });

  it('writes a failure to the job summary', async () => {
    inputs({ base: 'missing' });
    await expect(main()).rejects.toThrow('The base "missing" is not a commit in this repository.');
    expect(writeFailureSummary).toHaveBeenCalledWith('The base "missing" is not a commit in this repository.');
    expect(setOutput).not.toHaveBeenCalled();
    expect(writeSummary).not.toHaveBeenCalled();
  });

  it('writes an invalid input to the job summary', async () => {
    vi.mocked(parseActionInputs).mockImplementationOnce(() => {
      throw new Error('Invalid input "fail-on-none"');
    });
    await expect(main()).rejects.toThrow('Invalid input "fail-on-none"');
    expect(writeFailureSummary).toHaveBeenCalledWith('Invalid input "fail-on-none"');
  });

  it('keeps the original error if the failure summary cannot be written', async () => {
    vi.mocked(writeFailureSummary).mockRejectedValueOnce('no summary file');
    inputs({ base: 'missing' });
    await expect(main()).rejects.toThrow('The base "missing" is not a commit in this repository.');
    expect(warning).toHaveBeenCalledWith('Cannot write the job summary: no summary file');
  });

  it('fails for an invalid tag template before reading the repository', async () => {
    inputs({ tagFormat: '{name}/v', workingDirectory: '/nonexistent' });
    await expect(main()).rejects.toThrow('Invalid input "tag-format":');
  });

  it('passes on unexpected errors while parsing the tag template', async () => {
    vi.mocked(parseTagTemplate).mockImplementationOnce(() => {
      throw new TypeError('unexpected');
    });
    inputs();
    await expect(main()).rejects.toThrow(new TypeError('unexpected'));
  });
});

import { warning } from '@actions/core';
import { cloneGitFixture, createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ParsedActionInputs, WorkflowEvent } from './gitleaks-scan.types.js';
import { resolveScanTarget } from './scan-target.js';

vi.mock('@actions/core', () => ({ warning: vi.fn() }));

const zero = '0'.repeat(40);

let origin: GitFixture;
let clone: GitFixture;
let shallow: GitFixture;
let single: GitFixture;
let first: string;
let feature: string;
let tagObject: string;
let release: string;

/**
 * Creates the inputs for a repository.
 *
 * @param fixture - The repository.
 * @returns The inputs.
 */
function inputsOf(fixture: GitFixture): ParsedActionInputs {
  return {
    workingDirectory: fixture.dir,
    scope: 'changes',
    logOpts: '',
    config: '',
    baselinePath: '',
    failOnFindings: true,
  };
}

/**
 * Creates a push event.
 *
 * @param before - The previous commit.
 * @param after - The pushed commit or tag object.
 * @param ref - The pushed ref.
 * @returns The event.
 */
function push(before: string, after: string, ref = 'refs/heads/feature'): WorkflowEvent {
  return { name: 'push', payload: { before, after, ref } };
}

/**
 * Abbreviates a SHA like the action does.
 *
 * @param sha - The SHA.
 * @returns The first seven characters.
 */
function short(sha: string): string {
  return sha.slice(0, 7);
}

beforeAll(async () => {
  origin = await createGitFixture();
  await origin.git(['commit', '--quiet', '--allow-empty', '-m', 'first']);
  first = await origin.git(['rev-parse', 'HEAD']);
  await origin.git(['switch', '--quiet', '--create', 'feature']);
  await origin.git(['commit', '--quiet', '--allow-empty', '-m', 'second']);
  await origin.git(['commit', '--quiet', '--allow-empty', '-m', 'third']);
  feature = await origin.git(['rev-parse', 'HEAD']);
  await origin.git(['switch', '--quiet', '--detach', first]);
  await origin.git(['commit', '--quiet', '--allow-empty', '-m', 'release']);
  release = await origin.git(['rev-parse', 'HEAD']);
  await origin.git(['tag', '--annotate', '--message', 'Release v1.0.0', 'v1.0.0']);
  tagObject = await origin.git(['rev-parse', 'refs/tags/v1.0.0']);
  await origin.git(['switch', '--quiet', 'feature']);
  [clone, shallow, single] = await Promise.all([
    cloneGitFixture(origin.dir, { args: ['--no-local'] }),
    cloneGitFixture(`file://${origin.dir}`, { args: ['--depth=1'] }),
    cloneGitFixture(origin.dir, { args: ['--no-local', '--single-branch', '--branch', 'feature'] }),
  ]);
});

afterAll(async () => {
  await Promise.all([origin, clone, shallow, single].map(async fixture => fixture.cleanup()));
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('resolveScanTarget in a repository', () => {
  it('scans the pushed commits', async () => {
    expect(await resolveScanTarget(inputsOf(clone), push(first, feature))).toEqual({
      mode: 'git',
      logOpts: `--end-of-options ${feature} ^${first}`,
      description: `changes ${short(first)}..${short(feature)} (2 commits)`,
      shallow: false,
    });
  });

  it('scans the commits of a new branch that no other branch contains', async () => {
    expect(await resolveScanTarget(inputsOf(clone), push(zero, feature))).toMatchObject({
      logOpts: `--not --exclude=origin/HEAD --exclude=origin/feature --remotes --not --end-of-options ${feature}`,
      description: `changes ${short(feature)} not on other branches (2 commits)`,
    });
    expect(warning).not.toHaveBeenCalled();
  });

  it('scans the new commits after a force push', async () => {
    const forcePush = push('1'.repeat(40), feature);
    expect(await resolveScanTarget(inputsOf(clone), forcePush)).toMatchObject({
      description: `changes ${short(feature)} not on other branches (2 commits)`,
    });
  });

  it('scans the commit of a pushed annotated tag', async () => {
    const target = await resolveScanTarget(inputsOf(clone), push(zero, tagObject, 'refs/tags/v1.0.0'));
    expect(target.logOpts).toBe(`--not --remotes --not --end-of-options ${release}`);
    expect(target.description).toBe(`changes ${short(release)} not on other branches (1 commit)`);
  });

  it('scans the history of a new branch without other branches, with a warning', async () => {
    expect(await resolveScanTarget(inputsOf(single), push(zero, feature))).toMatchObject({ description: 'history' });
    expect(warning).toHaveBeenCalledWith(
      'A new branch or tag has no previous commit and no other remote branch to compare with; scanning the whole history.',
    );
  });

  it('marks the commits of a new branch in a shallow clone as incomplete', async () => {
    expect(await resolveScanTarget(inputsOf(shallow), push(zero, feature))).toMatchObject({ shallow: true });
  });

  it('fails if the previous commit is missing in a shallow clone', async () => {
    await expect(resolveScanTarget(inputsOf(shallow), push(first, feature))).rejects.toThrow(
      `The base commit ${short(first)} of the push event is not in the repository (shallow clone). Check it out with "fetch-depth: 0".`,
    );
  });
});

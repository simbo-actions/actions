import { warning } from '@actions/core';
import { GitRepositoryError } from '@simbo/git-repository';
import { EventCommitsError, getEventCommits, type EventCommits } from '@simbo/github-event-commits';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ParsedActionInputs, WorkflowEvent } from './gitleaks-scan.types.js';
import { resolveScanTarget, toRepositoryError } from './scan-target.js';

vi.mock('@actions/core', () => ({ warning: vi.fn() }));
vi.mock('@simbo/github-event-commits', async importOriginal => ({
  ...(await importOriginal<typeof import('@simbo/github-event-commits')>()),
  getEventCommits: vi.fn(),
}));

const base = 'a'.repeat(40);
const head = 'b'.repeat(40);

const inputs: ParsedActionInputs = {
  workingDirectory: 'repo',
  scope: 'auto',
  logOpts: '',
  config: '',
  baselinePath: '',
  failOnFindings: true,
};

const pullRequest: WorkflowEvent = {
  name: 'pull_request',
  payload: { pull_request: { base: { sha: base }, head: { sha: head } } },
};

/**
 * Creates the commits of an event, as `getEventCommits` resolves them.
 *
 * @param commits - The fields that differ from a range of three commits.
 * @returns The commits.
 */
function eventCommits(commits: Partial<EventCommits> = {}): EventCommits {
  return {
    kind: 'range',
    reason: undefined,
    range: { event: 'push', base, head, ref: 'refs/heads/feature' },
    selection: { include: [head], exclude: [base] },
    revisionArguments: ['--end-of-options', head, `^${base}`],
    count: 3,
    shallow: false,
    ...commits,
  };
}

describe('toRepositoryError', () => {
  it('explains a directory without a Git repository', () => {
    const error = toRepositoryError(new GitRepositoryError('no repository', 'no-repository', undefined), 'repo');
    expect(error).toEqual(new Error('"repo" is not a Git repository. Check it out first, or use the scope "files".'));
  });

  it('keeps other errors', () => {
    const error = new GitRepositoryError('unknown', 'unknown-ref', undefined);
    expect(toRepositoryError(error, 'repo')).toBe(error);
  });
});

describe('resolveScanTarget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getEventCommits).mockResolvedValue(eventCommits());
  });

  it('scans the files for the scope "files"', async () => {
    expect(await resolveScanTarget({ ...inputs, scope: 'files' }, pullRequest)).toEqual({
      mode: 'dir',
      logOpts: '',
      description: 'files',
    });
    expect(getEventCommits).not.toHaveBeenCalled();
  });

  it('uses the log options over the scope', async () => {
    expect(await resolveScanTarget({ ...inputs, logOpts: '--since=2024-01-01' }, pullRequest)).toEqual({
      mode: 'git',
      logOpts: '--since=2024-01-01',
      description: 'commits of "--since=2024-01-01"',
    });
  });

  it('scans the history for the scope "history"', async () => {
    expect(await resolveScanTarget({ ...inputs, scope: 'history' }, pullRequest)).toEqual({
      mode: 'git',
      logOpts: '',
      description: 'history',
    });
    expect(getEventCommits).not.toHaveBeenCalled();
  });

  it('scans the commits of the event range', async () => {
    expect(await resolveScanTarget(inputs, pullRequest)).toEqual({
      mode: 'git',
      logOpts: `--end-of-options ${head} ^${base}`,
      description: 'changes aaaaaaa..bbbbbbb (3 commits)',
      shallow: false,
    });
    expect(getEventCommits).toHaveBeenCalledWith('pull_request', pullRequest.payload, { cwd: 'repo' });
  });

  it('scans the commits of the event also for the scope "changes"', async () => {
    vi.mocked(getEventCommits).mockResolvedValue(eventCommits({ count: 1 }));
    expect(await resolveScanTarget({ ...inputs, scope: 'changes' }, pullRequest)).toMatchObject({
      description: 'changes aaaaaaa..bbbbbbb (1 commit)',
    });
  });

  it('scans the commits that no other branch contains', async () => {
    const revisionArguments = ['--not', '--remotes', '--not', '--end-of-options', head];
    vi.mocked(getEventCommits).mockResolvedValue(
      eventCommits({ kind: 'unseen', reason: 'new-ref', revisionArguments, count: 2 }),
    );
    expect(await resolveScanTarget(inputs, pullRequest)).toEqual({
      mode: 'git',
      logOpts: revisionArguments.join(' '),
      description: 'changes bbbbbbb not on other branches (2 commits)',
      shallow: false,
    });
    expect(warning).not.toHaveBeenCalled();
  });

  it('scans the history of a new ref without other branches, with a warning', async () => {
    vi.mocked(getEventCommits).mockResolvedValue(eventCommits({ kind: 'history', reason: 'new-ref' }));
    expect(await resolveScanTarget(inputs, pullRequest)).toEqual({
      mode: 'git',
      logOpts: '',
      description: 'history',
      shallow: false,
    });
    expect(warning).toHaveBeenCalledWith(
      'A new branch or tag has no previous commit and no other remote branch to compare with; scanning the whole history.',
    );
  });

  it('scans the history after a force push without other branches, with a warning', async () => {
    vi.mocked(getEventCommits).mockResolvedValue(eventCommits({ kind: 'history', reason: 'force-push' }));
    expect(await resolveScanTarget(inputs, pullRequest)).toMatchObject({ description: 'history' });
    expect(warning).toHaveBeenCalledWith(
      'The previous commit aaaaaaa is gone (force push) and no other remote branch to compare with; scanning the whole history.',
    );
  });

  it('names the commits as resolved in the repository', async () => {
    const commit = 'c'.repeat(40);
    vi.mocked(getEventCommits).mockResolvedValue(
      eventCommits({ kind: 'unseen', reason: 'new-ref', selection: { include: [commit] } }),
    );
    expect(await resolveScanTarget(inputs, pullRequest)).toMatchObject({
      description: 'changes ccccccc not on other branches (3 commits)',
    });
  });

  it.each([
    ['unseen', true],
    ['history', true],
    ['range', false],
  ] as const)('marks %s commits of a shallow clone as incomplete: %s', async (kind, shallow) => {
    vi.mocked(getEventCommits).mockResolvedValue(
      eventCommits({ kind, reason: kind === 'range' ? undefined : 'new-ref', shallow: true }),
    );
    expect(await resolveScanTarget(inputs, pullRequest)).toMatchObject({ shallow });
  });

  it('fails if the head commit is missing in a shallow clone', async () => {
    vi.mocked(getEventCommits).mockRejectedValue(
      new EventCommitsError('missing', 'missing-head', head, true, undefined),
    );
    await expect(resolveScanTarget(inputs, pullRequest)).rejects.toThrow(
      'The head commit bbbbbbb of the pull_request event is not in the repository (shallow clone). Check it out with "fetch-depth: 0".',
    );
  });

  it('fails if the base commit is missing', async () => {
    vi.mocked(getEventCommits).mockRejectedValue(
      new EventCommitsError('missing', 'missing-base', base, false, undefined),
    );
    await expect(resolveScanTarget(inputs, pullRequest)).rejects.toThrow(
      'The base commit aaaaaaa of the pull_request event is not in the repository. Check it out with "fetch-depth: 0".',
    );
  });

  it('fails outside of a Git repository', async () => {
    vi.mocked(getEventCommits).mockRejectedValue(new GitRepositoryError('none', 'no-repository', undefined));
    await expect(resolveScanTarget(inputs, pullRequest)).rejects.toThrow(
      '"repo" is not a Git repository. Check it out first, or use the scope "files".',
    );
  });

  it('scans the history for other events with the scope "auto"', async () => {
    vi.mocked(getEventCommits).mockResolvedValue(undefined);
    expect(await resolveScanTarget(inputs, { name: 'schedule', payload: {} })).toMatchObject({
      description: 'history',
    });
  });

  it('fails for other events with the scope "changes"', async () => {
    vi.mocked(getEventCommits).mockResolvedValue(undefined);
    await expect(resolveScanTarget({ ...inputs, scope: 'changes' }, { name: 'schedule', payload: {} })).rejects.toThrow(
      'The scope "changes" needs a pull_request, merge_group, or push event with commits, but the event is "schedule".',
    );
  });
});

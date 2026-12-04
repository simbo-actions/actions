import { info, setOutput } from '@actions/core';
import { createOctokit } from '@simbo/github-actions-octokit';
import type { PlatformCheckResult } from '@simbo/platform-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';
import { IssueUpdateError, syncIssue } from './issue.js';
import { main } from './main.js';
import type { ParsedActionInputs } from './platform-check.types.js';
import { formatReport } from './report.js';
import { runCheck } from './run-check.js';
import { writeSummary } from './summary.js';

vi.mock('@actions/core', () => ({ info: vi.fn(), setOutput: vi.fn() }));
vi.mock('@simbo/github-actions-octokit', () => ({ createOctokit: vi.fn(() => ({})) }));
vi.mock('./action-inputs.js', () => ({ parseActionInputs: vi.fn() }));
vi.mock('./run-check.js', () => ({ runCheck: vi.fn() }));
vi.mock('./report.js', () => ({ formatReport: vi.fn(() => 'Report') }));
vi.mock('./issue.js', async importOriginal => ({
  ...(await importOriginal<typeof import('./issue.js')>()),
  syncIssue: vi.fn(),
}));
vi.mock('./summary.js', () => ({ writeSummary: vi.fn() }));

const inputs: ParsedActionInputs = {
  workingDirectory: '.',
  config: '',
  token: 'token',
  owner: 'owner',
  repo: 'repo',
  issue: true,
  issueTitle: 'Platform check findings',
  issueAuthor: 'github-actions[bot]',
  issueLabel: '',
  issueNote: 'Note',
  failOnFindings: false,
};
const finding = { check: 'lib', change: 'raise', message: 'Raise lib', subject: 'tsconfig.json' } as const;

/**
 * Creates a result of the check.
 *
 * @param findings - The number of findings.
 * @returns The result.
 */
function result(findings: number): PlatformCheckResult {
  return { date: '2026-12-02', findings: Array.from({ length: findings }, () => finding) } as PlatformCheckResult;
}

describe('main', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('GITHUB_SERVER_URL', 'https://github.com');
    vi.stubEnv('GITHUB_REPOSITORY', 'owner/repo');
    vi.stubEnv('GITHUB_RUN_ID', '42');
    vi.mocked(parseActionInputs).mockReturnValue(inputs);
    vi.mocked(runCheck).mockResolvedValue({ root: '/repo', configPath: undefined, result: result(0) });
    vi.mocked(syncIssue).mockResolvedValue({ action: 'none', url: '' });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reports a current repository', async () => {
    await main();

    expect(runCheck).toHaveBeenCalledWith('.', '');
    expect(formatReport).toHaveBeenCalledWith(result(0), '/repo');
    expect(createOctokit).toHaveBeenCalledWith('token');
    expect(syncIssue).toHaveBeenCalledWith(
      {},
      { owner: 'owner', repo: 'repo' },
      {
        query: { title: 'Platform check findings', author: 'github-actions[bot]', label: '' },
        findings: 0,
        report: 'Report',
        note: 'Note',
        run: { date: '2026-12-02', url: 'https://github.com/owner/repo/actions/runs/42' },
      },
    );
    expect(vi.mocked(setOutput).mock.calls).toEqual([
      ['status', 'current'],
      ['findings', '0'],
      ['report', 'Report'],
      ['issue-url', ''],
    ]);
    expect(writeSummary).toHaveBeenCalledWith({
      status: 'current',
      findings: 0,
      configPath: undefined,
      issue: { action: 'none', url: '' },
      report: 'Report',
    });
    expect(info).toHaveBeenCalledWith('Platform check: everything is current.');
  });

  it('reports findings and the issue', async () => {
    vi.mocked(runCheck).mockResolvedValue({ root: '/repo', configPath: './c.yml', result: result(2) });
    vi.mocked(syncIssue).mockResolvedValue({ action: 'created', url: 'https://issue/8' });

    await main();

    expect(vi.mocked(setOutput).mock.calls).toEqual([
      ['status', 'findings'],
      ['findings', '2'],
      ['report', 'Report'],
      ['issue-url', 'https://issue/8'],
    ]);
    expect(writeSummary).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'findings', findings: 2, configPath: './c.yml' }),
    );
    expect(info).toHaveBeenCalledWith('Platform check: 2 findings.');
    expect(info).toHaveBeenCalledWith('Issue created: https://issue/8');
  });

  it('leaves the issue alone with "issue: false"', async () => {
    vi.mocked(parseActionInputs).mockReturnValue({ ...inputs, issue: false });

    await main();

    expect(createOctokit).not.toHaveBeenCalled();
    expect(syncIssue).not.toHaveBeenCalled();
  });

  it('uses defaults for a run URL without environment', async () => {
    vi.stubEnv('GITHUB_SERVER_URL', undefined);
    vi.stubEnv('GITHUB_REPOSITORY', undefined);
    vi.stubEnv('GITHUB_RUN_ID', undefined);

    await main();

    expect(vi.mocked(syncIssue).mock.calls[0][2].run.url).toBe('https://github.com//actions/runs/');
  });

  it('fails on findings with "fail-on-findings" after reporting them', async () => {
    vi.mocked(parseActionInputs).mockReturnValue({ ...inputs, failOnFindings: true });
    vi.mocked(runCheck).mockResolvedValue({ root: '/repo', configPath: undefined, result: result(1) });

    await expect(main()).rejects.toThrow('The platform check has 1 finding (fail-on-findings).');
    expect(syncIssue).toHaveBeenCalled();
    expect(writeSummary).toHaveBeenCalled();
  });

  it('names several findings with "fail-on-findings"', async () => {
    vi.mocked(parseActionInputs).mockReturnValue({ ...inputs, failOnFindings: true });
    vi.mocked(runCheck).mockResolvedValue({ root: '/repo', configPath: undefined, result: result(3) });

    await expect(main()).rejects.toThrow('The platform check has 3 findings (fail-on-findings).');
  });

  it('passes with "fail-on-findings" when everything is current', async () => {
    vi.mocked(parseActionInputs).mockReturnValue({ ...inputs, failOnFindings: true });

    await expect(main()).resolves.toBeUndefined();
  });

  it('reports the result before passing on an error of the issue', async () => {
    vi.mocked(runCheck).mockResolvedValue({ root: '/repo', configPath: undefined, result: result(1) });
    vi.mocked(syncIssue).mockRejectedValue(new Error('Resource not accessible by integration'));

    await expect(main()).rejects.toThrow('Resource not accessible by integration');
    expect(vi.mocked(setOutput).mock.calls).toEqual([
      ['status', 'findings'],
      ['findings', '1'],
      ['report', 'Report'],
      ['issue-url', ''],
    ]);
    expect(writeSummary).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'findings', issue: { action: 'failed', url: '' } }),
    );
    expect(info).toHaveBeenCalledWith('Platform check: 1 finding.');
  });

  it('names the issue that was changed in part before an error', async () => {
    vi.mocked(syncIssue).mockRejectedValue(new IssueUpdateError('https://issue/7', new Error('Server Error')));

    await expect(main()).rejects.toThrow('Failed to update the issue https://issue/7.');
    expect(setOutput).toHaveBeenCalledWith('issue-url', 'https://issue/7');
    expect(writeSummary).toHaveBeenCalledWith(
      expect.objectContaining({ issue: { action: 'failed', url: 'https://issue/7' } }),
    );
  });

  it('reports the causes of an error of the check', async () => {
    vi.mocked(runCheck).mockRejectedValue(
      new Error('Failed to parse the config file: ./platform-check.config.yml', {
        cause: new Error('Unexpected token at line 3'),
      }),
    );

    await expect(main()).rejects.toThrow('Failed to parse the config file');
    expect(setOutput).toHaveBeenCalledWith(
      'report',
      'Failed to parse the config file: ./platform-check.config.yml\nCaused by: Unexpected token at line 3',
    );
  });

  it('reports a check error that is not an Error', async () => {
    vi.mocked(runCheck).mockRejectedValue({ code: 42 });

    await expect(main()).rejects.toEqual({ code: 42 });
    expect(setOutput).toHaveBeenCalledWith('report', '{"code":42}');
  });

  it('reports a check error that is a string', async () => {
    vi.mocked(runCheck).mockRejectedValue('offline');

    await expect(main()).rejects.toBe('offline');
    expect(setOutput).toHaveBeenCalledWith('report', 'offline');
  });

  it('passes on a non-error value of the issue as an error', async () => {
    vi.mocked(syncIssue).mockRejectedValue('rate limit');

    await expect(main()).rejects.toThrow('rate limit');
  });

  it('reports an error and leaves the issue unchanged', async () => {
    vi.mocked(runCheck).mockRejectedValue(new Error('Failed to fetch the Node.js release schedule'));

    await expect(main()).rejects.toThrow('Failed to fetch the Node.js release schedule');
    expect(syncIssue).not.toHaveBeenCalled();
    expect(vi.mocked(setOutput).mock.calls).toEqual([
      ['status', 'error'],
      ['findings', '0'],
      ['report', 'Failed to fetch the Node.js release schedule'],
      ['issue-url', ''],
    ]);
    expect(writeSummary).toHaveBeenCalledWith({
      status: 'error',
      findings: 0,
      configPath: undefined,
      issue: { action: 'none', url: '' },
      report: 'Failed to fetch the Node.js release schedule',
    });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { addComment, closeIssue, createIssue, findOpenIssue, updateIssueBody, type Octokit } from './github-api.js';
import { createIssueBody, IssueUpdateError, syncIssue } from './issue.js';
import { MAX_ISSUE_BODY_LENGTH } from './platform-check-constants.js';

vi.mock('./github-api.js', () => ({
  addComment: vi.fn(),
  closeIssue: vi.fn(),
  createIssue: vi.fn(),
  findOpenIssue: vi.fn(),
  updateIssueBody: vi.fn(),
}));

const octokit = {} as Octokit;
const repository = { owner: 'owner', repo: 'repo' };
const run = { date: '2026-12-02', url: 'https://run' };
const query = { title: 'Platform check findings', author: 'github-actions[bot]', label: 'maintenance' };
const open = { number: 7, title: 'Platform check findings', html_url: 'https://issue/7' };

describe('createIssueBody', () => {
  it('starts with the status line and the report', () => {
    expect(createIssueBody({ findings: 1, report: 'Report', note: '', run })).toBe(
      'The platform check of 2026-12-02 has 1 finding: [workflow run](https://run).\n\nReport',
    );
  });

  it('puts the note first', () => {
    expect(createIssueBody({ findings: 2, report: 'Report', note: 'See the runbook.', run })).toBe(
      'See the runbook.\n\nThe platform check of 2026-12-02 has 2 findings: [workflow run](https://run).\n\nReport',
    );
  });

  it('truncates a long report at the end of a line', () => {
    const line = `| ${'x'.repeat(98)} |`;
    const report = Array.from({ length: 1000 }, () => line).join('\n');
    const body = createIssueBody({ findings: 1, report, note: '', run });

    expect(body.length).toBeLessThanOrEqual(MAX_ISSUE_BODY_LENGTH);
    expect(body).toMatch(new RegExp(`\\| x+ \\|\\n\\n… The report is truncated`));
  });

  it('does not split a character when truncating a single line', () => {
    const head = 'The platform check of 2026-12-02 has 1 finding: [workflow run](https://run).\n\n';
    const hint = '\n\n… The report is truncated; the job summary of the [workflow run](https://run) has all of it.';
    const fill = 'x'.repeat(MAX_ISSUE_BODY_LENGTH - hint.length - head.length - 1);
    const body = createIssueBody({ findings: 1, report: `${fill}${'😀'.repeat(hint.length)}`, note: '', run });

    expect(body).toBe(`${head}${fill}${hint}`);
  });

  it('truncates a report that does not fit into an issue', () => {
    const body = createIssueBody({ findings: 1, report: 'x'.repeat(MAX_ISSUE_BODY_LENGTH), note: '', run });

    expect(body).toHaveLength(MAX_ISSUE_BODY_LENGTH);
    expect(body).toMatch(
      /… The report is truncated; the job summary of the \[workflow run\]\(https:\/\/run\) has all of it\.$/,
    );
  });
});

describe('syncIssue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(findOpenIssue).mockResolvedValue(undefined);
    vi.mocked(createIssue).mockResolvedValue({ ...open, number: 8, html_url: 'https://issue/8' });
  });

  it('changes nothing without findings and without an issue', async () => {
    expect(await syncIssue(octokit, repository, { query, findings: 0, report: 'Report', note: '', run })).toEqual({
      action: 'none',
      url: '',
    });
    expect(findOpenIssue).toHaveBeenCalledWith(octokit, repository, query);
    expect(addComment).not.toHaveBeenCalled();
    expect(closeIssue).not.toHaveBeenCalled();
  });

  it('closes an open issue with a comment when everything is current', async () => {
    vi.mocked(findOpenIssue).mockResolvedValue(open);

    expect(await syncIssue(octokit, repository, { query, findings: 0, report: 'Report', note: '', run })).toEqual({
      action: 'closed',
      url: 'https://issue/7',
    });
    expect(addComment).toHaveBeenCalledWith(
      octokit,
      repository,
      7,
      'The platform check of 2026-12-02 found everything current: [workflow run](https://run).',
    );
    expect(closeIssue).toHaveBeenCalledWith(octokit, repository, 7);
  });

  it('creates an issue for findings', async () => {
    expect(await syncIssue(octokit, repository, { query, findings: 2, report: 'Report', note: '', run })).toEqual({
      action: 'created',
      url: 'https://issue/8',
    });
    expect(createIssue).toHaveBeenCalledWith(octokit, repository, {
      title: 'Platform check findings',
      body: createIssueBody({ findings: 2, report: 'Report', note: '', run }),
      label: 'maintenance',
    });
    expect(updateIssueBody).not.toHaveBeenCalled();
  });

  it('replaces the body of an open issue and adds a comment with the date', async () => {
    vi.mocked(findOpenIssue).mockResolvedValue(open);

    expect(await syncIssue(octokit, repository, { query, findings: 1, report: 'Report', note: 'Note', run })).toEqual({
      action: 'updated',
      url: 'https://issue/7',
    });
    expect(updateIssueBody).toHaveBeenCalledWith(
      octokit,
      repository,
      7,
      createIssueBody({ findings: 1, report: 'Report', note: 'Note', run }),
    );
    expect(addComment).toHaveBeenCalledWith(
      octokit,
      repository,
      7,
      'The platform check of 2026-12-02 has 1 finding; the description shows the current report: [workflow run](https://run).',
    );
    expect(createIssue).not.toHaveBeenCalled();
    expect(closeIssue).not.toHaveBeenCalled();
  });

  it('closes the issue before it comments, so that a failed comment is not repeated', async () => {
    vi.mocked(findOpenIssue).mockResolvedValue(open);

    await syncIssue(octokit, repository, { query, findings: 0, report: 'Report', note: '', run });

    expect(vi.mocked(closeIssue).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(addComment).mock.invocationCallOrder[0],
    );
  });

  it('names the issue if a request on it fails', async () => {
    vi.mocked(findOpenIssue).mockResolvedValue(open);
    vi.mocked(addComment).mockRejectedValueOnce(new Error('Server Error'));

    const result = syncIssue(octokit, repository, { query, findings: 1, report: 'Report', note: '', run });

    await expect(result).rejects.toBeInstanceOf(IssueUpdateError);
    await expect(result).rejects.toMatchObject({
      url: 'https://issue/7',
      message: 'Failed to update the issue https://issue/7.',
      cause: new Error('Server Error'),
    });
  });
});

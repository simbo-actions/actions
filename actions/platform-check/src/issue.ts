import {
  addComment,
  closeIssue,
  createIssue,
  findOpenIssue,
  updateIssueBody,
  type IssueQuery,
  type Octokit,
  type RepositoryRef,
} from './github-api.js';
import { MAX_ISSUE_BODY_LENGTH } from './platform-check-constants.js';
import type { IssueResult, RunInfo } from './platform-check.types.js';

/**
 * Formats a number of findings.
 *
 * @param findings - The number of findings.
 * @returns For example `1 finding` or `3 findings`.
 */
function formatCount(findings: number): string {
  return `${findings} finding${findings === 1 ? '' : 's'}`;
}

/**
 * Creates the body of the issue: the optional note, a status line with the
 * date and a link to the run, and the report. A report that does not fit into
 * an issue is truncated with a hint to the job summary.
 *
 * @param params - The body parameters.
 * @param params.findings - The number of findings.
 * @param params.report - The report as Markdown.
 * @param params.note - A note for the top of the issue, or an empty string.
 * @param params.run - The date of the check and the URL of the run.
 * @returns The body.
 */
export function createIssueBody(params: { findings: number; report: string; note: string; run: RunInfo }): string {
  const { run } = params;
  const head = [
    ...(params.note ? [params.note] : []),
    `The platform check of ${run.date} has ${formatCount(params.findings)}: [workflow run](${run.url}).`,
  ].join('\n\n');
  const body = `${head}\n\n${params.report}`;
  if (body.length <= MAX_ISSUE_BODY_LENGTH) {
    return body;
  }
  const hint = `\n\n… The report is truncated; the job summary of the [workflow run](${run.url}) has all of it.`;
  return `${body.slice(0, MAX_ISSUE_BODY_LENGTH - hint.length)}${hint}`;
}

/**
 * Brings the issue of the action up to date with the result of the check:
 *
 * - findings without an open issue create one;
 * - findings with an open issue replace its body and add a comment with the date;
 * - no findings close an open issue with a comment.
 *
 * @param octokit - The Octokit client.
 * @param repository - The repository.
 * @param params - The issue parameters.
 * @param params.query - How to find the issue: title, author, and optional label.
 * @param params.findings - The number of findings.
 * @param params.report - The report as Markdown.
 * @param params.note - A note for the top of the issue, or an empty string.
 * @param params.run - The date of the check and the URL of the run.
 * @returns What the action did, and the URL of the issue it changed.
 */
export async function syncIssue(
  octokit: Octokit,
  repository: RepositoryRef,
  params: { query: IssueQuery; findings: number; report: string; note: string; run: RunInfo },
): Promise<IssueResult> {
  const { query, findings, run } = params;
  const issue = await findOpenIssue(octokit, repository, query);

  if (findings === 0) {
    if (!issue) {
      return { action: 'none', url: '' };
    }
    await addComment(
      octokit,
      repository,
      issue.number,
      `The platform check of ${run.date} found everything current: [workflow run](${run.url}).`,
    );
    await closeIssue(octokit, repository, issue.number);
    return { action: 'closed', url: issue.html_url };
  }

  const body = createIssueBody(params);
  if (!issue) {
    const created = await createIssue(octokit, repository, { title: query.title, body, label: query.label });
    return { action: 'created', url: created.html_url };
  }
  await updateIssueBody(octokit, repository, issue.number, body);
  await addComment(
    octokit,
    repository,
    issue.number,
    `The platform check of ${run.date} has ${formatCount(findings)}; the description shows the current report: [workflow run](${run.url}).`,
  );
  return { action: 'updated', url: issue.html_url };
}

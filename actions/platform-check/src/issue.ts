import { plural } from '@simbo/plural';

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
 * An error of a request after the issue was found, with the URL of the issue,
 * which may already be changed in part.
 */
export class IssueUpdateError extends Error {
  /**
   * The URL of the issue.
   */
  public readonly url: string;

  /**
   * Creates the error.
   *
   * @param url - The URL of the issue.
   * @param cause - The error of the request.
   */
  public constructor(url: string, cause: unknown) {
    super(`Failed to update the issue ${url}.`, { cause });
    this.name = 'IssueUpdateError';
    this.url = url;
  }
}

/**
 * Shortens text to at most a length, at the end of a line if there is one, so
 * that no table row, code span, or character is cut in half.
 *
 * @param text - The text.
 * @param maxLength - The maximum length.
 * @returns The shortened text.
 */
function truncate(text: string, maxLength: number): string {
  const cut = text.slice(0, Math.max(0, maxLength));
  const lineEnd = cut.lastIndexOf('\n');
  if (lineEnd > 0) {
    return cut.slice(0, lineEnd);
  }
  // A single long line: do not split a surrogate pair.
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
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
    `The platform check of ${run.date} has ${plural(params.findings, 'finding')}: [workflow run](${run.url}).`,
  ].join('\n\n');
  const body = `${head}\n\n${params.report}`;
  if (body.length <= MAX_ISSUE_BODY_LENGTH) {
    return body;
  }
  const hint = `\n\n… The report is truncated; the job summary of the [workflow run](${run.url}) has all of it.`;
  const report = truncate(params.report, MAX_ISSUE_BODY_LENGTH - head.length - 2 - hint.length);
  return `${head}\n\n${report}${hint}`;
}

/**
 * Brings the issue of the action up to date with the result of the check:
 *
 * - findings without an open issue create one;
 * - findings with an open issue replace its body and add a comment with the date;
 * - no findings close an open issue with a comment.
 *
 * A failed request on a found issue throws an {@link IssueUpdateError} with its URL.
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

  if (findings === 0 && !issue) {
    return { action: 'none', url: '' };
  }
  const body = createIssueBody(params);
  if (!issue) {
    const created = await createIssue(octokit, repository, { title: query.title, body, label: query.label });
    return { action: 'created', url: created.html_url };
  }

  try {
    if (findings === 0) {
      // Close first: if the comment fails, a later run does not repeat it.
      await closeIssue(octokit, repository, issue.number);
      await addComment(
        octokit,
        repository,
        issue.number,
        `The platform check of ${run.date} found everything current: [workflow run](${run.url}).`,
      );
      return { action: 'closed', url: issue.html_url };
    }
    await updateIssueBody(octokit, repository, issue.number, body);
    await addComment(
      octokit,
      repository,
      issue.number,
      `The platform check of ${run.date} has ${plural(findings, 'finding')}; the description shows the current report: [workflow run](${run.url}).`,
    );
    return { action: 'updated', url: issue.html_url };
  } catch (error) {
    throw new IssueUpdateError(issue.html_url, error);
  }
}

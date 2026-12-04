import { env } from 'node:process';

import { info, setOutput } from '@actions/core';
import { createOctokit } from '@simbo/github-actions-octokit';
import { plural } from '@simbo/plural';

import { parseActionInputs } from './action-inputs.js';
import { IssueUpdateError, syncIssue } from './issue.js';
import type { CheckOutcome, IssueResult, ParsedActionInputs } from './platform-check.types.js';
import { formatReport } from './report.js';
import { runCheck } from './run-check.js';
import { writeSummary } from './summary.js';

/**
 * Gets the URL of the current workflow run, for links in the issue.
 *
 * @returns The URL.
 */
function getRunUrl(): string {
  const serverUrl = env.GITHUB_SERVER_URL ?? 'https://github.com';
  return `${serverUrl}/${env.GITHUB_REPOSITORY ?? ''}/actions/runs/${env.GITHUB_RUN_ID ?? ''}`;
}

/**
 * Describes an error with the messages of all its causes, as the step log does.
 *
 * @param error - The error, of any type.
 * @returns The message, with one "Caused by:" line per cause.
 */
function describeError(error: unknown): string {
  const messages: string[] = [];
  const seen = new Set<unknown>();
  let current = error;
  while (current !== undefined && !seen.has(current)) {
    seen.add(current);
    messages.push(
      current instanceof Error ? current.message : typeof current === 'string' ? current : JSON.stringify(current),
    );
    current = current instanceof Error ? current.cause : undefined;
  }
  return messages.join('\nCaused by: ');
}

/**
 * Runs the check, and reports an error in the outputs and the job summary
 * before passing it on.
 *
 * @param inputs - The action inputs.
 * @returns The outcome of the check.
 * @throws {Error} if the check fails.
 */
async function runCheckOrReport(inputs: ParsedActionInputs): Promise<CheckOutcome> {
  try {
    return await runCheck(inputs.workingDirectory, inputs.config);
  } catch (error) {
    const message = describeError(error);
    setOutput('status', 'error');
    setOutput('findings', '0');
    setOutput('report', message);
    setOutput('issue-url', '');
    await writeSummary({
      status: 'error',
      findings: 0,
      configPath: undefined,
      issue: { action: 'none', url: '' },
      report: message,
    });
    throw error;
  }
}

/**
 * Brings the issue up to date, and catches an error so that the result can
 * still be reported before the error is passed on.
 *
 * @param inputs - The action inputs.
 * @param params - The issue parameters.
 * @param params.findings - The number of findings.
 * @param params.report - The report as Markdown.
 * @param params.date - The date of the check.
 * @returns What the action did with the issue, and the error if it failed.
 */
async function updateIssue(
  inputs: ParsedActionInputs,
  params: { findings: number; report: string; date: string },
): Promise<{ issue: IssueResult; error?: Error }> {
  try {
    const issue = await syncIssue(
      createOctokit(inputs.token),
      { owner: inputs.owner, repo: inputs.repo },
      {
        query: { title: inputs.issueTitle, author: inputs.issueAuthor, label: inputs.issueLabel },
        findings: params.findings,
        report: params.report,
        note: inputs.issueNote,
        run: { date: params.date, url: getRunUrl() },
      },
    );
    if (issue.action !== 'none') {
      info(`Issue ${issue.action}: ${issue.url}`);
    }
    return { issue };
  } catch (error) {
    return {
      issue: { action: 'failed', url: error instanceof IssueUpdateError ? error.url : '' },
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}

/**
 * Main entry point for the platform-check action.
 *
 * Checks the Node.js and ECMAScript targets of the repository, reports the
 * result, and tracks findings in an issue.
 *
 * @throws {Error} if an input is invalid, the check fails, an API request
 * fails, or there are findings with `fail-on-findings`; the result is reported
 * in the outputs and the job summary before an API error is passed on.
 */
export async function main(): Promise<void> {
  const inputs = parseActionInputs();
  const { root, configPath, result } = await runCheckOrReport(inputs);
  const findings = result.findings.length;
  const status = findings === 0 ? 'current' : 'findings';
  const report = formatReport(result, root);
  info(`Platform check: ${findings === 0 ? 'everything is current' : plural(findings, 'finding')}.`);

  const { issue, error } = inputs.issue
    ? await updateIssue(inputs, { findings, report, date: result.date })
    : { issue: { action: 'none', url: '' } satisfies IssueResult };

  setOutput('status', status);
  setOutput('findings', String(findings));
  setOutput('report', report);
  setOutput('issue-url', issue.url);
  await writeSummary({ status, findings, configPath, issue, report });

  if (error !== undefined) {
    throw error;
  }
  if (inputs.failOnFindings && findings > 0) {
    throw new Error(`The platform check has ${plural(findings, 'finding')} (fail-on-findings).`);
  }
}

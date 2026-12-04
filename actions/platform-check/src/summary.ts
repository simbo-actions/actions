import { summary } from '@actions/core';
import { plural } from '@simbo/plural';

import type { CheckStatus, IssueResult } from './platform-check.types.js';

/**
 * Escapes text for the HTML of the job summary.
 *
 * @param text - The text.
 * @returns The escaped text.
 */
export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Formats what happened to the issue for the status line.
 *
 * @param issue - What the action did with the issue, and its URL.
 * @returns The text, or an empty string if nothing happened.
 */
function formatIssue(issue: IssueResult): string {
  switch (issue.action) {
    case 'none': {
      return '';
    }
    case 'failed': {
      return ' · ❌ the issue could not be updated';
    }
    default: {
      return ` · <a href="${issue.url}">issue</a> ${issue.action}`;
    }
  }
}

/**
 * Writes the result to the job summary: a status line with the number of
 * findings, the configuration, and the issue, then the report.
 *
 * @param params - The summary parameters.
 * @param params.status - The result of the check.
 * @param params.findings - The number of findings.
 * @param params.configPath - The configuration file, or `undefined` for the defaults.
 * @param params.issue - What the action did with the issue, and its URL.
 * @param params.report - The report as Markdown, or the error message.
 */
export async function writeSummary(params: {
  status: CheckStatus;
  findings: number;
  configPath: string | undefined;
  issue: IssueResult;
  report: string;
}): Promise<void> {
  summary.addHeading('🧭 Platform Check', 2);
  if (params.status === 'error') {
    summary
      .addRaw(`❌ The check failed; the issue is unchanged.`, true)
      .addRaw(`<pre>${escapeHtml(params.report)}</pre>`, true);
    await summary.write();
    return;
  }
  const config = params.configPath ? `<code>${escapeHtml(params.configPath)}</code>` : 'default configuration';
  const status = params.status === 'current' ? '✅ Everything is current' : `⚠️ ${plural(params.findings, 'finding')}`;
  summary.addRaw(`${status} · ${config}${formatIssue(params.issue)}`, true).addRaw(`\n${params.report}\n`, true);
  await summary.write();
}

import { summary } from '@actions/core';
import { annotate, code, escapeHtml, headerRow, statusLine } from '@simbo/github-actions-report';
import { plural } from '@simbo/plural';
import { parseSarif } from '@simbo/sarif';

import { SHORT_SHA_LENGTH } from './gitleaks-scan-constants.js';
import type { Finding } from './gitleaks-scan.types.js';

/**
 * Reads the findings from a SARIF report of Gitleaks.
 *
 * Only rule, location, and commit are read; author data and the (redacted)
 * secret are left out.
 *
 * @param content - The SARIF report.
 * @returns The findings.
 * @throws {Error} if the report is not a valid SARIF report.
 */
export function parseSarifReport(content: string): Finding[] {
  return parseSarif(content, { fingerprints: ['commitSha'] }).map(
    ({
      ruleId: rule = 'unknown',
      file = '',
      startLine: line = 1,
      partialFingerprints: { commitSha: commit = '' },
    }) => ({
      rule,
      file,
      line,
      commit,
    }),
  );
}

/**
 * Formats a number of findings.
 *
 * @param count - The number.
 * @returns For example `1 potential secret` or `3 potential secrets`.
 */
export function potentialSecrets(count: number): string {
  return plural(count, 'potential secret');
}

/**
 * Reports every finding as annotation at its file and line, so that it shows
 * in the pull request diff. A finding in a file outside of the workspace is
 * annotated without a location; its message names the file and line instead.
 *
 * @param findings - The findings.
 * @param params - The report parameters.
 * @param params.workingDirectory - The scanned repository, with symbolic links resolved.
 * @param params.workspace - The workspace annotation paths are relative to, with symbolic links resolved.
 * @param params.failing - Whether the findings fail the action: errors instead of warnings.
 */
export function annotateFindings(
  findings: Finding[],
  params: { workingDirectory: string; workspace: string; failing: boolean },
): void {
  annotate(
    findings.map(({ rule, file, line, commit }) => ({
      message: `Potential secret (rule "${rule}") ${commit ? `added in commit ${commit}` : 'in the working tree'}.`,
      file,
      line,
    })),
    { workspace: params.workspace, rootDir: params.workingDirectory, failing: params.failing, title: 'Gitleaks' },
  );
}

/**
 * Writes the result to the job summary: a status line, the findings, and
 * what was scanned.
 *
 * @param findings - The findings.
 * @param params - The summary parameters.
 * @param params.scanned - What was scanned.
 * @param params.version - The Gitleaks version.
 * @param params.failing - Whether the findings fail the action.
 */
export async function writeSummary(
  findings: Finding[],
  params: { scanned: string; version: string; failing: boolean },
): Promise<void> {
  summary.addHeading('🔐 Gitleaks Scan', 2);
  if (findings.length === 0) {
    summary.addRaw(statusLine('success', 'No potential secrets found.'), true);
  } else {
    summary
      .addRaw(
        statusLine(
          params.failing ? 'failure' : 'warning',
          `<strong>${potentialSecrets(findings.length)} found.</strong>`,
        ),
        true,
      )
      .addTable([
        headerRow('Rule', 'File', 'Line', 'Commit'),
        ...findings.map(({ rule, file, line, commit }) => [
          code(rule),
          escapeHtml(file),
          String(line),
          commit ? code(commit.slice(0, SHORT_SHA_LENGTH)) : '–',
        ]),
      ])
      .addRaw(
        'Revoke real secrets first, then remove them; add false positives to <code>.gitleaksignore</code>.',
        true,
      );
  }
  summary.addRaw(`<sub>Scanned: ${escapeHtml(params.scanned)} · Gitleaks ${params.version}</sub>`, true);
  await summary.write();
}

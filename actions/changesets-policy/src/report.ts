import { summary } from '@actions/core';
import { annotate, code, escapeHtml, headerRow, statusLine } from '@simbo/github-actions-report';
import { plural } from '@simbo/plural';

import type { PolicyResult, Reason, Rule } from './changesets-policy.types.js';

/**
 * Describes why a changeset is required or not.
 */
const REASONS: Record<Reason, string> = {
  'changed-packages': 'packages changed',
  always: 'every change needs a changeset',
  never: 'changesets are never required',
  'no-changed-packages': 'no package changed',
  'exempt-author': 'the author is exempt',
  'exempt-label': 'a label exempts it',
  'no-base': 'there is no base to compare with',
};

/**
 * The titles of the annotations per rule.
 */
const TITLES: Record<Rule, string> = {
  invalid: 'Invalid Changeset',
  missing: 'Missing Changeset',
  consumed: 'Consumed Changeset',
  'unreleased-base': 'Unreleased Base',
};

/**
 * Describes the result in one line, for the log.
 *
 * @param result - The result of the policy.
 * @returns The description.
 */
export function describeResult(result: PolicyResult): string {
  const { requirement, status, violations } = result;
  const scope = result.base ? ` since "${result.base}"` : '';
  const required = requirement.required
    ? `changeset required (${REASONS[requirement.reason]})`
    : `no changeset required (${REASONS[requirement.reason]})`;
  return `${plural(status.files.length, 'changeset')}${scope}, ${required}, ${plural(violations.length, 'violation')}.`;
}

/**
 * Annotates every violation, on its file if it has one inside the workspace.
 *
 * @param result - The result of the policy.
 * @param params - The workspace the annotation paths are relative to, and whether violations fail the action.
 * @param params.workspace - The absolute directory of the checkout, with symbolic links resolved.
 * @param params.failing - Whether violations fail the action.
 */
export function annotateViolations(result: PolicyResult, params: { workspace: string; failing: boolean }): void {
  for (const rule of Object.keys(TITLES) as Rule[]) {
    const violations = result.violations.filter(violation => violation.rule === rule);
    if (violations.length > 0) {
      annotate(
        violations.map(({ file, message }) => (file ? { message, file } : { message })),
        { workspace: params.workspace, rootDir: result.status.rootDir, failing: params.failing, title: TITLES[rule] },
      );
    }
  }
}

/**
 * Builds the table row of one rule.
 *
 * @param rule - The name of the rule.
 * @param ok - Whether the rule holds, or `undefined` if it is not checked.
 * @param html - The details.
 * @param failing - Whether violations fail the action.
 * @returns The table row.
 */
function ruleRow(rule: string, ok: boolean | undefined, html: string, failing: boolean): string[] {
  const status = ok === undefined ? 'info' : ok ? 'success' : failing ? 'failure' : 'warning';
  return [statusLine(status, rule), html];
}

/**
 * Describes the result of the rule for consumed changesets.
 *
 * @param result - The result of the policy.
 * @returns The HTML text.
 */
function consumedText(result: PolicyResult): string {
  if (!result.consumedChecked) {
    return 'Not checked: "forbid-consumed" is off.';
  }
  return result.consumedFiles.length === 0
    ? 'No changeset was released before.'
    : `Released before: ${result.consumedFiles.map(file => code(file)).join(', ')}.`;
}

/**
 * Describes the result of the rule for a released base.
 *
 * @param result - The result of the policy.
 * @returns The HTML text.
 */
function baseText(result: PolicyResult): string {
  const { releasedBranch, baseProblems, unreleasedBaseFiles, droppedBaseFiles } = result;
  if (!releasedBranch) {
    return 'Not checked for this base.';
  }
  if (baseProblems > 0) {
    return `Not checked: the changesets have ${plural(baseProblems, 'problem')}.`;
  }
  const parts = [
    unreleasedBaseFiles.length > 0 && `has ${plural(unreleasedBaseFiles.length, 'unreleased changeset')}`,
    droppedBaseFiles.length > 0 && `would lose ${plural(droppedBaseFiles.length, 'unreleased changeset')}`,
  ].filter(Boolean);
  return `${code(releasedBranch)} ${parts.length > 0 ? parts.join(' and ') : 'has no unreleased changesets'}.`;
}

/**
 * Builds the table rows of all rules.
 *
 * @param result - The result of the policy.
 * @param failing - Whether violations fail the action.
 * @returns The table rows.
 */
function ruleRows(result: PolicyResult, failing: boolean): string[][] {
  const { requirement, releasedBranch } = result;
  const count = (rule: Rule): number => result.violations.filter(violation => violation.rule === rule).length;
  const invalid = count('invalid');
  const consumed = count('consumed');
  const unreleased = count('unreleased-base') > 0;

  const requirementText = requirement.required
    ? `Required (${REASONS[requirement.reason]}); ${requirement.satisfied ? 'added' : 'missing'}.`
    : `Not required: ${REASONS[requirement.reason]}.`;

  return [
    ruleRow(
      'Valid',
      invalid === 0,
      invalid === 0 ? 'All changesets are valid.' : `${plural(invalid, 'problem')}.`,
      failing,
    ),
    ruleRow(
      'Changeset',
      requirement.required ? requirement.satisfied : undefined,
      escapeHtml(requirementText),
      failing,
    ),
    ruleRow('Not consumed', result.consumedChecked ? consumed === 0 : undefined, consumedText(result), failing),
    ruleRow(
      'Released base',
      releasedBranch && result.baseProblems === 0 ? !unreleased : undefined,
      baseText(result),
      failing,
    ),
  ];
}

/**
 * Joins file names for the job summary.
 *
 * @param files - The file names.
 * @returns The escaped, comma-separated names.
 */
function fileList(files: string[]): string {
  return files.map(file => escapeHtml(file)).join(', ');
}

/**
 * Writes the rules, the changed packages, and the changesets to the job summary.
 *
 * @param result - The result of the policy.
 * @param failing - Whether violations fail the action.
 */
export async function writeSummary(result: PolicyResult, failing: boolean): Promise<void> {
  const { requirement, status, violations } = result;

  summary.addHeading('🛡️ Changesets Policy', 2);
  summary.addRaw(
    violations.length === 0
      ? statusLine('success', 'The changesets follow the policy.')
      : statusLine(
          failing ? 'failure' : 'warning',
          `<strong>${plural(violations.length, 'violation')} of the policy.</strong>`,
        ),
    true,
  );
  summary.addTable([headerRow('Rule', 'Result'), ...ruleRows(result, failing)]);

  if (requirement.packages.length > 0) {
    summary.addTable([
      headerRow('Changed Package', 'Files'),
      ...requirement.packages.map(({ name, files }) => [code(name), files.map(file => escapeHtml(file)).join('<br>')]),
    ]);
  }

  if (violations.length > 0) {
    summary.addTable([
      headerRow('Rule', 'File', 'Violation'),
      ...violations.map(({ rule, file, message }) => [
        escapeHtml(TITLES[rule]),
        file ? code(file) : '–',
        escapeHtml(message).replaceAll('\n', '<br>'),
      ]),
    ]);
  }

  const notes = [
    status.added.length > 0 && `Added changesets: ${fileList(status.added)}`,
    status.changed.length > 0 && `Changed changesets: ${fileList(status.changed)}`,
  ].filter(Boolean);
  if (notes.length > 0) {
    summary.addRaw(`<sub>${notes.join(' · ')}</sub>`, true);
  }
  await summary.write();
}

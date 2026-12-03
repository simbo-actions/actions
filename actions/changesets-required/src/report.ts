import { summary } from '@actions/core';
import { plural } from '@simbo/plural';
import escapeHtml from 'escape-html';

import { MAX_FILES_IN_MESSAGE } from './changesets-required-constants.js';
import type { Requirement } from './changesets-required.types.js';

/**
 * Describes why a changeset is required or not.
 */
const REASONS: Record<Requirement['reason'], string> = {
  'changed-packages': 'packages changed',
  always: 'every change needs a changeset',
  'no-changed-packages': 'no package changed',
  'exempt-author': 'the author is exempt',
  'exempt-label': 'a label exempts it',
};

/**
 * Formats the files of a package for a message, with at most a few files.
 *
 * @param files - The files.
 * @returns The files, for example "a.ts, b.ts, and 3 more".
 */
function formatFiles(files: string[]): string {
  const shown = files.slice(0, MAX_FILES_IN_MESSAGE).join(', ');
  const more = files.length - MAX_FILES_IN_MESSAGE;
  return more > 0 ? `${shown}, and ${more} more` : shown;
}

/**
 * Describes the requirement in one line, for the log.
 *
 * @param requirement - The requirement.
 * @returns The description.
 */
export function describeRequirement(requirement: Requirement): string {
  if (!requirement.required) {
    return `No changeset required: ${REASONS[requirement.reason]}.`;
  }
  const added = `${plural(requirement.addedFiles.length, 'changeset')} added`;
  return `Changeset required (${REASONS[requirement.reason]}); ${added}, ${requirement.releasing ? 'releasing' : 'releasing nothing'}.`;
}

/**
 * Builds the message for a requirement that is not satisfied: what requires a
 * changeset and why the added ones do not count.
 *
 * @param requirement - The requirement.
 * @returns The message.
 */
export function unsatisfiedMessage(requirement: Requirement): string {
  const missing = requirement.addedFiles.length > 0 ? 'none that releases a package was added' : 'none was added';
  const lines =
    requirement.reason === 'always'
      ? [`A changeset is required for every change, but ${missing}.`]
      : [
          `A changeset is required, but ${missing}. Changed packages:`,
          ...requirement.packages.map(({ name, files }) => `- ${name}: ${formatFiles(files)}`),
        ];
  if (requirement.addedFiles.length > 0) {
    lines.push(
      `The added changesets release no package: ${requirement.addedFiles.join(', ')}. Name a package with a version type other than "none", or allow empty changesets.`,
    );
  }
  if (requirement.invalidFiles.length > 0) {
    lines.push(`Invalid changesets do not count: ${requirement.invalidFiles.join(', ')}.`);
  }
  return lines.join('\n');
}

/**
 * Writes the requirement, the changed packages, and the added changesets to the
 * job summary.
 *
 * @param requirement - The requirement.
 * @param failing - Whether an unsatisfied requirement fails the action.
 */
export async function writeSummary(requirement: Requirement, failing: boolean): Promise<void> {
  summary.addHeading('📝 Changesets Required', 2);
  if (!requirement.required) {
    summary.addRaw(`✅ No changeset required: ${REASONS[requirement.reason]}.`, true);
  } else if (requirement.satisfied) {
    summary.addRaw(`✅ Changeset required (${REASONS[requirement.reason]}) and added.`, true);
  } else {
    summary.addRaw(
      `${failing ? '❌' : '⚠️'} <strong>Changeset required (${REASONS[requirement.reason]}), but missing.</strong>`,
      true,
    );
  }

  if (requirement.packages.length > 0) {
    summary.addTable([
      [
        { data: 'Changed Package', header: true },
        { data: 'Files', header: true },
      ],
      ...requirement.packages.map(({ name, files }) => [
        `<code>${escapeHtml(name)}</code>`,
        files.map(file => escapeHtml(file)).join('<br>'),
      ]),
    ]);
  }

  const notes = [
    requirement.addedFiles.length > 0 &&
      `Added changesets: ${requirement.addedFiles.map(file => escapeHtml(file)).join(', ')}`,
    requirement.invalidFiles.length > 0 &&
      `Invalid changesets: ${requirement.invalidFiles.map(file => escapeHtml(file)).join(', ')}`,
  ].filter(Boolean);
  if (notes.length > 0) {
    summary.addRaw(`<sub>${notes.join(' · ')}</sub>`, true);
  }
  await summary.write();
}

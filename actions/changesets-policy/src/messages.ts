import { truncateList } from '@simbo/github-actions-report';

import { MAX_FILES_IN_MESSAGE } from './changesets-policy-constants.js';
import type { Requirement } from './changesets-policy.types.js';

/**
 * Builds the message for a requirement that is not satisfied: what requires a
 * changeset and why the changesets there do not count.
 *
 * @param requirement - The requirement.
 * @param params - The changesets that could count.
 * @param params.candidates - The changeset files that count if they are valid and not consumed: added, and with "allow-changed" also changed.
 * @param params.changed - The changeset files that exist on the base and are changed.
 * @param params.allowChanged - Whether changed changesets count.
 * @returns The message.
 */
export function missingMessage(
  requirement: Requirement,
  params: { candidates: string[]; changed: string[]; allowChanged: boolean },
): string {
  const kind = params.allowChanged ? 'added or changed' : 'added';
  const missing =
    requirement.countingFiles.length > 0 ? `none that releases a package was ${kind}` : `none was ${kind}`;
  const lines =
    requirement.reason === 'always'
      ? [`A changeset is required for every change, but ${missing}.`]
      : [
          `A changeset is required, but ${missing}. Changed packages:`,
          ...requirement.packages.map(({ name, files }) => `- ${name}: ${truncateList(files, MAX_FILES_IN_MESSAGE)}`),
        ];
  if (requirement.countingFiles.length > 0) {
    lines.push(
      `These changesets release no package: ${requirement.countingFiles.join(', ')}. Name a package with a version type other than "none", or allow empty changesets.`,
    );
  }
  if (!params.allowChanged && params.changed.length > 0) {
    lines.push(
      `Changesets that exist on the base and are only changed do not count: ${params.changed.join(', ')}. Add a new changeset.`,
    );
  }
  const ignored = params.candidates.filter(file => !requirement.countingFiles.includes(file));
  if (ignored.length > 0) {
    lines.push(`Invalid or consumed changesets do not count: ${ignored.join(', ')}.`);
  }
  return lines.join('\n');
}

/**
 * Builds the message for a changeset that a release consumed already.
 *
 * @returns The message.
 */
export function consumedMessage(): string {
  return 'A release consumed this changeset already; releasing it again would repeat its changes in the changelog. Remove it, for example by rebasing a stacked branch onto the released base.';
}

/**
 * Builds the message for a base branch with unreleased changesets.
 *
 * @param branch - The base branch.
 * @param files - The unreleased changeset files of the base.
 * @returns The message.
 */
export function unreleasedBaseMessage(branch: string, files: string[]): string {
  return `The base branch "${branch}" has unreleased changesets, so its last merge is not released yet: ${truncateList(files, MAX_FILES_IN_MESSAGE)}. Update the branch once the release is on "${branch}".`;
}

/**
 * Builds the message for pending changesets of the base that the pull request
 * removes without releasing their packages.
 *
 * @param branch - The base branch.
 * @param files - The removed changeset files.
 * @returns The message.
 */
export function droppedBaseMessage(branch: string, files: string[]): string {
  return `The pull request removes unreleased changesets of the base branch "${branch}" without changing the versions of their packages, so their changes would be missing from the changelog: ${truncateList(files, MAX_FILES_IN_MESSAGE)}. Restore them, or release them with "changeset version".`;
}

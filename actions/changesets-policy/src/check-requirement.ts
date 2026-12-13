import type { ChangesetStatus } from '@simbo/changesets-utils';

import type { ParsedActionInputs, PullRequestContext, Reason, Requirement } from './changesets-policy.types.js';

/**
 * Decides whether a pull request is exempt from changesets.
 *
 * Both the author of the pull request and the actor of the run must be exempt:
 * the author alone would exempt the pull request of a bot that someone else
 * changed, the actor alone the pull request of a person that a bot updated.
 *
 * @param inputs - The parsed inputs.
 * @param context - The pull request context.
 * @returns The reason of the exemption, or `undefined` if it is not exempt.
 */
export function findExemption(
  inputs: Pick<ParsedActionInputs, 'exemptAuthors' | 'exemptLabels'>,
  context: PullRequestContext,
): Reason | undefined {
  const { author, actor, labels } = context;
  if (author && inputs.exemptAuthors.includes(author) && inputs.exemptAuthors.includes(actor)) {
    return 'exempt-author';
  }
  if (labels.some(label => inputs.exemptLabels.includes(label))) {
    return 'exempt-label';
  }
  return undefined;
}

/**
 * Finds the reason why no changeset is required, before the changed packages
 * are read: no base, `require: never`, or an exemption.
 *
 * @param inputs - The parsed inputs.
 * @param context - The pull request context.
 * @param base - The ref to compare with, or an empty string without a base.
 * @returns The reason, or `undefined` if the changed packages decide.
 */
export function findSkipReason(
  inputs: ParsedActionInputs,
  context: PullRequestContext,
  base: string,
): Reason | undefined {
  if (!base) {
    return 'no-base';
  }
  if (inputs.require === 'never') {
    return 'never';
  }
  return findExemption(inputs, context);
}

/**
 * Checks whether the changes since the base need a changeset, and whether one
 * is there that counts: valid, not consumed, and added, or changed if allowed.
 *
 * @param inputs - The parsed inputs.
 * @param params - What is known about the changes and the changesets.
 * @param params.skipReason - The reason from `findSkipReason()`, if there is one.
 * @param params.packages - The changed packages that Changesets would version; empty with a skip reason.
 * @param params.status - The status of the changesets since the base.
 * @param params.consumedFiles - The changeset files that a release consumed already.
 * @returns The requirement.
 */
export function checkRequirement(
  inputs: ParsedActionInputs,
  params: {
    skipReason: Reason | undefined;
    packages: Requirement['packages'];
    status: ChangesetStatus;
    consumedFiles: string[];
  },
): Requirement {
  const { skipReason, packages, status, consumedFiles } = params;
  const reason =
    skipReason ??
    (inputs.require === 'always' ? 'always' : packages.length > 0 ? 'changed-packages' : 'no-changed-packages');
  if (reason !== 'always' && reason !== 'changed-packages') {
    return { required: false, satisfied: true, reason, packages, countingFiles: [], releasing: false };
  }

  const excluded = new Set([...status.problems.flatMap(problem => problem.file ?? []), ...consumedFiles]);
  const countingFiles = candidateFiles(inputs, status).filter(file => !excluded.has(file));
  const counting = new Set(countingFiles);
  const releasing = status.releases.some(release => release.changesets.some(file => counting.has(file)));
  return {
    required: true,
    satisfied: inputs.allowEmpty ? countingFiles.length > 0 : releasing,
    reason,
    packages,
    countingFiles,
    releasing,
  };
}

/**
 * Returns the changesets that can count for the requirement: added, and with
 * "allow-changed" also changed.
 *
 * @param inputs - The parsed inputs.
 * @param status - The status of the changesets since the base.
 * @returns The changeset files.
 */
export function candidateFiles(
  inputs: Pick<ParsedActionInputs, 'allowChanged'>,
  status: Pick<ChangesetStatus, 'added' | 'changed'>,
): string[] {
  return inputs.allowChanged ? [...status.added, ...status.changed] : status.added;
}

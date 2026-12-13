import { getPackagesRequiringChangesets, type ChangesetStatus } from '@simbo/changesets-utils';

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
 * Checks whether the changes since the base need a changeset, and whether one
 * is there that counts: valid, not consumed, and added, or changed if allowed.
 *
 * @param inputs - The parsed inputs.
 * @param context - The pull request context.
 * @param params - The base and what is known about the changesets.
 * @param params.base - The ref to compare with, or an empty string without a base.
 * @param params.status - The status of the changesets since the base.
 * @param params.consumedFiles - The changeset files that a release consumed already.
 * @returns The requirement.
 * @throws {Error} if the repository cannot be read.
 */
export async function checkRequirement(
  inputs: ParsedActionInputs,
  context: PullRequestContext,
  params: { base: string; status: ChangesetStatus; consumedFiles: string[] },
): Promise<Requirement> {
  const { base, status, consumedFiles } = params;
  if (!base) {
    return { required: false, satisfied: true, reason: 'no-base', packages: [], countingFiles: [], releasing: false };
  }
  const changed = await getPackagesRequiringChangesets({ cwd: inputs.workingDirectory, base });
  const packages = changed.map(({ name, files }) => ({ name, files }));

  const reason = decideReason(inputs, context, packages.length > 0);
  if (reason !== 'always' && reason !== 'changed-packages') {
    return { required: false, satisfied: true, reason, packages, countingFiles: [], releasing: false };
  }

  const excluded = new Set([...status.problems.flatMap(problem => problem.file ?? []), ...consumedFiles]);
  const candidates = inputs.allowChanged ? [...status.added, ...status.changed] : status.added;
  const countingFiles = candidates.filter(file => !excluded.has(file));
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
 * Decides why a changeset is required or not.
 *
 * @param inputs - The parsed inputs.
 * @param context - The pull request context.
 * @param hasChangedPackages - Whether packages changed that Changesets would version.
 * @returns The reason.
 */
function decideReason(inputs: ParsedActionInputs, context: PullRequestContext, hasChangedPackages: boolean): Reason {
  if (inputs.require === 'never') {
    return 'never';
  }
  const exemption = findExemption(inputs, context);
  if (exemption) {
    return exemption;
  }
  if (inputs.require === 'always') {
    return 'always';
  }
  return hasChangedPackages ? 'changed-packages' : 'no-changed-packages';
}

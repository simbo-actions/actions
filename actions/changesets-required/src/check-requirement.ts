import { getChangesetStatus, getPackagesRequiringChangesets } from '@simbo/changesets-utils';

import type { ParsedActionInputs, PullRequestContext, Reason, Requirement } from './changesets-required.types.js';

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
 * is added, with the rules of Changesets.
 *
 * @param inputs - The parsed inputs.
 * @param context - The pull request context.
 * @returns The requirement.
 * @throws {Error} if no base is given outside a pull request, or the repository cannot be read.
 */
export async function checkRequirement(inputs: ParsedActionInputs, context: PullRequestContext): Promise<Requirement> {
  const base = inputs.base || context.defaultBase;
  if (!base) {
    throw new Error('Input "base" is required outside pull requests and merge groups: set the ref to compare with.');
  }
  const cwd = inputs.workingDirectory;
  const changed = await getPackagesRequiringChangesets({ cwd, base });
  const packages = changed.map(({ name, files }) => ({ name, files }));

  const exemption = findExemption(inputs, context);
  let reason: Reason;
  if (exemption) {
    reason = exemption;
  } else if (inputs.require === 'always') {
    reason = 'always';
  } else {
    reason = packages.length > 0 ? 'changed-packages' : 'no-changed-packages';
  }
  if (reason !== 'always' && reason !== 'changed-packages') {
    return { required: false, satisfied: true, reason, packages, addedFiles: [], invalidFiles: [], releasing: false };
  }

  const status = await getChangesetStatus({ cwd, since: base });
  const problemFiles = new Set(status.problems.flatMap(problem => problem.file ?? []));
  const addedFiles = status.files.filter(file => !problemFiles.has(file));
  const invalidFiles = status.files.filter(file => problemFiles.has(file));
  return {
    required: true,
    satisfied: inputs.allowEmpty ? addedFiles.length > 0 : status.releasing,
    reason,
    packages,
    addedFiles,
    invalidFiles,
    releasing: status.releasing,
  };
}

import { findConsumedChangesets, getChangesetStatus } from '@simbo/changesets-utils';

import { matchesBranch } from './branch-patterns.js';
import type { ParsedActionInputs, PolicyResult, PullRequestContext, Violation } from './changesets-policy.types.js';
import { checkRequirement } from './check-requirement.js';
import { consumedMessage, missingMessage, unreleasedBaseMessage } from './messages.js';

/**
 * Checks the changesets against the policy of the inputs.
 *
 * With a base, as in pull requests and merge groups, all rules apply to the
 * changesets added or changed since the merge base; validity always covers all
 * changesets. Without a base, as on a push, only validity and consumed
 * changesets are checked, for the changesets that `changeset version` would
 * consume.
 *
 * @param inputs - The parsed inputs.
 * @param context - The pull request context.
 * @returns The result with all violations.
 * @throws {Error} if the repository or its history cannot be read.
 */
export async function checkPolicy(inputs: ParsedActionInputs, context: PullRequestContext): Promise<PolicyResult> {
  const cwd = inputs.workingDirectory;
  const base = inputs.base || context.defaultBase;
  const status = await getChangesetStatus(base ? { cwd, since: base } : { cwd });

  const consumedFiles = inputs.forbidConsumed
    ? await findConsumedChangesets({
        cwd,
        files: base ? status.added : status.pending,
        refs: base ? ['HEAD', base] : ['HEAD'],
      })
    : [];

  const requirement = await checkRequirement(inputs, context, { base, status, consumedFiles });

  const releasedBranch =
    base && context.baseBranch && matchesBranch(context.baseBranch, inputs.releasedBranches) ? context.baseBranch : '';
  const unreleasedBaseFiles = releasedBranch ? await findUnreleasedFiles(cwd, base) : [];

  const violations: Violation[] = [
    ...status.problems.map(({ file, message }): Violation => ({ rule: 'invalid', message, ...(file && { file }) })),
    ...consumedFiles.map((file): Violation => ({ rule: 'consumed', message: consumedMessage(), file })),
  ];
  if (!requirement.satisfied) {
    violations.push({
      rule: 'missing',
      message: missingMessage(requirement, {
        added: status.added,
        changed: status.changed,
        allowChanged: inputs.allowChanged,
      }),
    });
  }
  if (unreleasedBaseFiles.length > 0) {
    violations.push({ rule: 'unreleased-base', message: unreleasedBaseMessage(releasedBranch, unreleasedBaseFiles) });
  }

  return { base, status, requirement, consumedFiles, unreleasedBaseFiles, releasedBranch, violations };
}

/**
 * Finds the changesets of the base that `changeset version` would consume.
 *
 * Invalid changesets on the base cannot be released, so they do not count
 * here: a pull request must be able to fix them, and the validity of all
 * changesets is checked anyway.
 *
 * @param cwd - A directory inside the repository.
 * @param base - The ref of the base.
 * @returns The unreleased changeset files, or none if the base has problems.
 */
async function findUnreleasedFiles(cwd: string, base: string): Promise<string[]> {
  const status = await getChangesetStatus({ cwd, ref: base });
  return status.problems.length === 0 ? status.pending : [];
}

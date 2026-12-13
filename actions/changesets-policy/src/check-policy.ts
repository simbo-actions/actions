import { join } from 'node:path';

import { isFile } from '@simbo/accessible';
import {
  findConsumedChangesets,
  getChangesetStatus,
  getPackagesRequiringChangesets,
  type ChangesetStatus,
} from '@simbo/changesets-utils';

import { matchesBranch } from './branch-patterns.js';
import type {
  ParsedActionInputs,
  PolicyResult,
  PullRequestContext,
  Requirement,
  Violation,
} from './changesets-policy.types.js';
import { candidateFiles, checkRequirement, findSkipReason } from './check-requirement.js';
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
  const skipReason = findSkipReason(inputs, context, base);
  const releasedBranch =
    base && context.baseBranch && matchesBranch(context.baseBranch, inputs.releasedBranches) ? context.baseBranch : '';

  const [consumedFiles, packages, unreleasedBase] = await Promise.all([
    inputs.forbidConsumed ? findConsumed(inputs, base, status) : [],
    skipReason ? [] : findChangedPackages(cwd, base),
    releasedBranch ? findUnreleasedBase(cwd, base, status.rootDir) : { files: [], problems: 0 },
  ]);

  const requirement = checkRequirement(inputs, { skipReason, packages, status, consumedFiles });

  const violations: Violation[] = [
    ...status.problems.map(({ file, message }): Violation => ({ rule: 'invalid', message, ...(file && { file }) })),
    ...consumedFiles.map((file): Violation => ({ rule: 'consumed', message: consumedMessage(), file })),
  ];
  if (!requirement.satisfied) {
    violations.push({
      rule: 'missing',
      message: missingMessage(requirement, {
        candidates: candidateFiles(inputs, status),
        changed: status.changed,
        allowChanged: inputs.allowChanged,
      }),
    });
  }
  if (unreleasedBase.files.length > 0) {
    violations.push({ rule: 'unreleased-base', message: unreleasedBaseMessage(releasedBranch, unreleasedBase.files) });
  }

  return {
    base,
    status,
    requirement,
    consumedChecked: inputs.forbidConsumed,
    consumedFiles,
    unreleasedBaseFiles: unreleasedBase.files,
    baseProblems: unreleasedBase.problems,
    releasedBranch,
    violations,
  };
}

/**
 * Finds the changesets that a release consumed already.
 *
 * With a base, only the added changesets count, and only a release on the
 * base consumes them: a changeset that the branch itself deleted and added
 * again is not consumed. Without a base, all pending changesets count against
 * the history of `HEAD`.
 *
 * @param inputs - The working directory and how consumed changesets are matched.
 * @param base - The ref of the base, or an empty string without a base.
 * @param status - The status of the changesets since the base.
 * @returns The consumed changeset files.
 */
async function findConsumed(
  inputs: Pick<ParsedActionInputs, 'workingDirectory' | 'consumedMatch'>,
  base: string,
  status: ChangesetStatus,
): Promise<string[]> {
  const options = { cwd: inputs.workingDirectory, match: inputs.consumedMatch };
  return findConsumedChangesets(
    base ? { ...options, files: status.added, refs: [base] } : { ...options, files: status.pending, refs: ['HEAD'] },
  );
}

/**
 * Reads the changed packages that Changesets would version, with their
 * changed files.
 *
 * @param cwd - A directory inside the repository.
 * @param base - The ref of the base.
 * @returns The changed packages.
 */
async function findChangedPackages(cwd: string, base: string): Promise<Requirement['packages']> {
  const changed = await getPackagesRequiringChangesets({ cwd, base });
  return changed.map(({ name, files }) => ({ name, files }));
}

/**
 * Finds the changesets of the base that `changeset version` would consume and
 * that still exist in the working tree: a pull request that releases them, such
 * as a version pull request, deletes them and may merge.
 *
 * Invalid changesets on the base cannot be released, so the base is not
 * checked then: a pull request must be able to fix them, and the validity of
 * all changesets is checked anyway.
 *
 * @param cwd - A directory inside the repository.
 * @param base - The ref of the base.
 * @param rootDir - The root of the working tree with `.changeset/`.
 * @returns The unreleased changeset files, and the number of problems of the base.
 */
async function findUnreleasedBase(
  cwd: string,
  base: string,
  rootDir: string,
): Promise<{ files: string[]; problems: number }> {
  const status = await getChangesetStatus({ cwd, ref: base });
  if (status.problems.length > 0) {
    return { files: [], problems: status.problems.length };
  }
  const exists = await Promise.all(status.pending.map(async file => isFile(join(rootDir, file))));
  return { files: status.pending.filter((_, index) => exists[index]), problems: 0 };
}

import { join } from 'node:path';

import {
  findConsumedChangesets,
  getChangesetStatus,
  getPackagesRequiringChangesets,
  type ChangesetStatus,
  type PackageRelease,
} from '@simbo/changesets-utils';
import { readPackageJson } from '@simbo/package-json';

import { findBranchOfRef, matchesBranch } from './branch-patterns.js';
import type {
  BaseCheck,
  ParsedActionInputs,
  PolicyResult,
  PullRequestContext,
  Requirement,
  Violation,
} from './changesets-policy.types.js';
import { candidateFiles, checkRequirement, findSkipReason } from './check-requirement.js';
import { consumedMessage, droppedBaseMessage, missingMessage, unreleasedBaseMessage } from './messages.js';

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
  // Only pull requests and merge groups have a base branch to merge into; an
  // explicit "base" names it more precisely, but does not make a push one.
  const [status, refBranch] = await Promise.all([
    getChangesetStatus(base ? { cwd, since: base } : { cwd }),
    context.baseBranch && inputs.base ? findBranchOfRef(cwd, inputs.base) : '',
  ]);
  const skipReason = findSkipReason(inputs, context, base);
  const baseBranch = refBranch || context.baseBranch;
  const releasedBranch = base && baseBranch && matchesBranch(baseBranch, inputs.releasedBranches) ? baseBranch : '';

  const [consumedFiles, packages, baseCheck] = await Promise.all([
    inputs.forbidConsumed ? findConsumed(inputs, base, status) : [],
    skipReason ? [] : findChangedPackages(cwd, base),
    releasedBranch ? checkBase(cwd, base, status) : { unreleased: [], dropped: [], problems: 0 },
  ]);

  const requirement = checkRequirement(inputs, { skipReason, packages, status, consumedFiles });

  const violations = collectViolations(inputs, { status, requirement, consumedFiles, releasedBranch, baseCheck });

  return {
    base,
    status,
    requirement,
    consumedChecked: inputs.forbidConsumed,
    consumedFiles,
    unreleasedBaseFiles: baseCheck.unreleased,
    droppedBaseFiles: baseCheck.dropped,
    baseProblems: baseCheck.problems,
    releasedBranch,
    violations,
  };
}

/**
 * Collects the violations of all rules.
 *
 * @param inputs - The parsed inputs.
 * @param params - The results of the rules.
 * @param params.status - The status of the changesets since the base.
 * @param params.requirement - The requirement of a changeset.
 * @param params.consumedFiles - The changeset files that a release consumed already.
 * @param params.releasedBranch - The base branch, if it must be released.
 * @param params.baseCheck - The unreleased and dropped changesets of the base.
 * @returns The violations.
 */
function collectViolations(
  inputs: ParsedActionInputs,
  params: {
    status: ChangesetStatus;
    requirement: Requirement;
    consumedFiles: string[];
    releasedBranch: string;
    baseCheck: BaseCheck;
  },
): Violation[] {
  const { status, requirement, consumedFiles, releasedBranch, baseCheck } = params;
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
  if (baseCheck.unreleased.length > 0) {
    violations.push({ rule: 'unreleased-base', message: unreleasedBaseMessage(releasedBranch, baseCheck.unreleased) });
  }
  if (baseCheck.dropped.length > 0) {
    violations.push({ rule: 'unreleased-base', message: droppedBaseMessage(releasedBranch, baseCheck.dropped) });
  }
  return violations;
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
 * Checks whether the base is released: finds the pending changesets of the
 * base that are still pending at `HEAD`, and those that `HEAD` removes without
 * releasing their packages.
 *
 * A pull request that releases the changesets, such as a version pull request,
 * removes them or, in pre mode, lists them in `.changeset/pre.json`, and
 * changes the versions of their packages; it may merge. A pull request that
 * removes them without a version change would drop their changes from the
 * changelog.
 *
 * Invalid changesets on the base or at `HEAD` keep the base from being
 * checked: a pull request must be able to fix them, and the validity of all
 * changesets is checked anyway.
 *
 * @param cwd - A directory inside the repository.
 * @param base - The ref of the base.
 * @param headStatus - The status of the changesets at `HEAD`, with all pending changesets.
 * @returns The unreleased and the dropped changeset files, and the number of problems.
 */
async function checkBase(cwd: string, base: string, headStatus: ChangesetStatus): Promise<BaseCheck> {
  const baseStatus = await getChangesetStatus({ cwd, ref: base });
  const problems = baseStatus.problems.length + headStatus.problems.length;
  if (problems > 0) {
    return { unreleased: [], dropped: [], problems };
  }
  const headPending = new Set(headStatus.allPending);
  const unreleased = baseStatus.pending.filter(file => headPending.has(file));
  const removed = new Set(baseStatus.pending.filter(file => !headPending.has(file)));
  const unchanged = await findUnchangedReleases(
    headStatus.rootDir,
    baseStatus.releases.filter(release => release.changesets.some(file => removed.has(file))),
  );
  const dropped = [...removed].filter(file => unchanged.some(release => release.changesets.includes(file)));
  return { unreleased, dropped, problems: 0 };
}

/**
 * Finds the releases of the base whose packages still have their old version
 * at `HEAD`.
 *
 * @param rootDir - The root of the working tree.
 * @param releases - The releases of the base.
 * @returns The releases that did not happen.
 */
async function findUnchangedReleases(rootDir: string, releases: PackageRelease[]): Promise<PackageRelease[]> {
  const versions = await Promise.all(releases.map(async release => readVersion(join(rootDir, release.dir))));
  return releases.filter((release, index) => versions[index] === release.oldVersion);
}

/**
 * Reads the version of a package.
 *
 * @param dir - The package directory.
 * @returns The version, or `undefined` if the package has no `package.json`, because the pull request removed or moved it.
 * @throws {Error} if the `package.json` exists but cannot be read or parsed.
 */
async function readVersion(dir: string): Promise<string | undefined> {
  try {
    return (await readPackageJson(dir)).version;
  } catch (error) {
    if (isMissingFile(error)) {
      return undefined;
    }
    throw error;
  }
}

/**
 * Checks whether reading a file failed because it does not exist.
 *
 * @param error - The error of `readPackageJson()`, which keeps the error of the file system as its cause.
 * @returns Whether the file or a directory of its path is missing.
 */
function isMissingFile(error: unknown): boolean {
  const code = error instanceof Error ? (error.cause as NodeJS.ErrnoException | undefined)?.code : undefined;
  return code === 'ENOENT' || code === 'ENOTDIR';
}

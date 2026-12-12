import { warning } from '@actions/core';
import { GitRepositoryError } from '@simbo/git-repository';
import { EventCommitsError, getEventCommits, type EventCommits } from '@simbo/github-event-commits';
import { plural } from '@simbo/plural';

import { SHORT_SHA_LENGTH } from './gitleaks-scan-constants.js';
import type { ParsedActionInputs, ScanTarget, WorkflowEvent } from './gitleaks-scan.types.js';

/**
 * Replaces the error for a directory without a Git repository by a message
 * that says how to fix it.
 *
 * @param error - The error of a Git query.
 * @param cwd - The directory that was queried.
 * @returns The error to throw.
 */
export function toRepositoryError(error: unknown, cwd: string): unknown {
  return error instanceof GitRepositoryError && error.reason === 'no-repository'
    ? new Error(`"${cwd}" is not a Git repository. Check it out first, or use the scope "files".`)
    : error;
}

/**
 * Abbreviates a commit SHA.
 *
 * @param sha - The SHA.
 * @returns The first characters.
 */
function short(sha: string): string {
  return sha.slice(0, SHORT_SHA_LENGTH);
}

/**
 * Formats a number of commits.
 *
 * @param count - The number.
 * @returns For example `1 commit` or `3 commits`.
 */
function commits(count: number): string {
  return plural(count, 'commit');
}

/**
 * The target that scans the whole history.
 */
const HISTORY: ScanTarget = { mode: 'git', logOpts: '', description: 'history' };

/**
 * Converts the commits of an event into a scan target.
 *
 * - `range`: the commits from the base to the head;
 * - `unseen`: for a new branch or a force push, the commits of the head that
 *   no other remote branch contains;
 * - `history`: the whole history, with a warning, if there is no other remote
 *   branch to compare with.
 *
 * The description names the commits as resolved in the repository, so that a
 * pushed annotated tag shows its commit instead of the tag object.
 *
 * @param eventCommits - The commits of the event.
 * @returns The scan target.
 */
function toScanTarget(eventCommits: EventCommits): ScanTarget {
  const { kind, reason, range, selection, revisionArguments, count } = eventCommits;
  // A range starts at a commit of the repository, so only the other kinds can miss commits of a shallow clone.
  const shallow = kind !== 'range' && eventCommits.shallow;
  if (kind === 'history') {
    const cause =
      reason === 'force-push'
        ? `The previous commit ${short(range.base ?? '')} is gone (force push)`
        : 'A new branch or tag has no previous commit';
    warning(`${cause} and no other remote branch to compare with; scanning the whole history.`);
    return { ...HISTORY, shallow };
  }
  const [head = range.head] = selection.include;
  const [base = range.base ?? ''] = selection.exclude ?? [];
  const description =
    kind === 'range'
      ? `changes ${short(base)}..${short(head)} (${commits(count)})`
      : `changes ${short(head)} not on other branches (${commits(count)})`;
  return { mode: 'git', logOpts: revisionArguments.join(' '), description, shallow };
}

/**
 * Gets the commits an event introduces.
 *
 * @param event - The workflow event.
 * @param cwd - The repository.
 * @returns The commits, or `undefined` for events without commits and deleted refs.
 * @throws {Error} if a commit of the event is missing, or the directory is not a Git repository.
 */
async function readEventCommits(event: WorkflowEvent, cwd: string): Promise<EventCommits | undefined> {
  try {
    return await getEventCommits(event.name, event.payload, { cwd });
  } catch (error) {
    if (error instanceof EventCommitsError) {
      const role = error.reason === 'missing-head' ? 'head' : 'base';
      throw new Error(
        `The ${role} commit ${short(error.sha)} of the ${event.name} event is not in the repository${error.shallow ? ' (shallow clone)' : ''}. Check it out with "fetch-depth: 0".`,
        { cause: error },
      );
    }
    throw toRepositoryError(error, cwd);
  }
}

/**
 * Determines what Gitleaks scans, from the inputs and the workflow event.
 *
 * - `files`: the files of the working tree;
 * - `log-opts`: the commits `git log` selects with them;
 * - `history`: all commits;
 * - `changes`: the commits of the event, or an error for events without
 *   commits;
 * - `auto`: like `changes`, but the whole history for events without commits.
 *
 * @param inputs - The action inputs.
 * @param event - The workflow event.
 * @returns The scan target.
 * @throws {Error} if the event has no commits for `changes`, or a commit of the event is missing.
 */
export async function resolveScanTarget(inputs: ParsedActionInputs, event: WorkflowEvent): Promise<ScanTarget> {
  const { scope, logOpts, workingDirectory } = inputs;
  if (scope === 'files') {
    return { mode: 'dir', logOpts: '', description: 'files' };
  }
  if (logOpts) {
    return { mode: 'git', logOpts, description: `commits of "${logOpts}"` };
  }
  if (scope === 'history') {
    return HISTORY;
  }
  const eventCommits = await readEventCommits(event, workingDirectory);
  if (eventCommits) {
    return toScanTarget(eventCommits);
  }
  if (scope === 'changes') {
    throw new Error(
      `The scope "changes" needs a pull_request, merge_group, or push event with commits, but the event is "${event.name}". Use the scope "auto" to scan the whole history for other events.`,
    );
  }
  return HISTORY;
}

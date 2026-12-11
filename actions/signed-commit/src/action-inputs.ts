import { env } from 'node:process';

import { getInput } from '@actions/core';
import { findRefNameProblem } from '@simbo/git-refs';
import { isCommitSha, parseBoolean, parseOption, parseRepository } from '@simbo/github-actions-utils';

import { parseCommitMessage } from './parse-commit-message.js';
import {
  DETECT_CHANGES_OPTIONS,
  IF_NO_CHANGES_OPTIONS,
  TAG_MESSAGE_PLACEHOLDER,
  TAG_TYPE_OPTIONS,
} from './signed-commit-constants.js';
import type { DetectChangesOption, IfNoChangesOption, ParsedActionInputs, TagType } from './signed-commit.types.js';

/**
 * Splits a multi-line input into a list of trimmed, non-empty lines.
 *
 * @param input - The raw input value.
 * @returns The list of lines.
 */
function parseLines(input: string): string[] {
  return input
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
}

/**
 * Finds the problem of a branch name, by the rules of `git check-ref-format --branch`.
 * The name "@" is rejected as well, as in earlier versions: in revisions, it
 * stands for `HEAD`.
 *
 * @param name - The name without `refs/heads/`.
 * @returns The problem, such as `contains ".."`, or `undefined` if the name is valid.
 */
function branchNameProblem(name: string): string | undefined {
  return name === '@' ? 'is "@"' : findRefNameProblem(name, { branch: true })?.message;
}

/**
 * Finds the problem of a tag name, by the rules of `git tag`.
 *
 * @param name - The name without `refs/tags/`.
 * @returns The problem, such as `contains ".."`, or `undefined` if the name is valid.
 */
function tagNameProblem(name: string): string | undefined {
  return findRefNameProblem(name, { tag: true })?.message;
}

/**
 * Parses the branch input.
 *
 * @returns The branch name without `refs/heads/` prefix.
 * @throws {Error} if the branch is empty or not a valid branch name.
 */
function parseBranch(): string {
  const branch = (getInput('branch') || (env.GITHUB_REF_NAME ?? '')).replace(/^refs\/heads\//, '');
  if (!branch) {
    throw new Error('Invalid input "branch": the branch must not be empty.');
  }
  const problem = branchNameProblem(branch);
  if (problem !== undefined) {
    throw new Error(`Invalid input "branch": "${branch}" is not a valid branch name; it ${problem}.`);
  }
  return branch;
}

/**
 * Parses the tag inputs.
 *
 * @returns The tag names, their type, and the message template of annotated tags.
 * @throws {Error} if a tag name or the tag type is invalid, or a message is set for lightweight tags.
 */
function parseTagInputs(): Pick<ParsedActionInputs, 'tags' | 'tagType' | 'tagMessage'> {
  const tags = getInput('tags').split(/\s+/).filter(Boolean);
  for (const tag of tags) {
    const problem = tagNameProblem(tag);
    if (problem !== undefined) {
      throw new Error(`Invalid input "tags": "${tag}" is not a valid tag name; it ${problem}.`);
    }
  }
  const tagType = parseOption<TagType>('tag-type', TAG_TYPE_OPTIONS, 'annotated');
  const tagMessage = getInput('tag-message');
  if (tagMessage && tagType === 'lightweight') {
    throw new Error('Invalid input "tag-message": a lightweight tag has no message; use "tag-type: annotated".');
  }
  return { tags, tagType, tagMessage: tagMessage || TAG_MESSAGE_PLACEHOLDER };
}

/**
 * Parses the action inputs from GitHub Actions.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if any input is missing or invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  const token = getInput('token', { required: true });
  const message = parseCommitMessage(getInput('message', { required: true }));
  const { owner, repo } = parseRepository();
  const branch = parseBranch();
  const workingDirectory = getInput('working-directory') || '.';
  const additionsList = parseLines(getInput('additions'));
  const deletionsList = parseLines(getInput('deletions'));
  const detectChanges = parseOption<DetectChangesOption>('detect-changes', DETECT_CHANGES_OPTIONS, 'all');
  const { tags, tagType, tagMessage } = parseTagInputs();
  const ifNoChanges = parseOption<IfNoChangesOption>('if-no-changes', IF_NO_CHANGES_OPTIONS, 'error');
  const sync = parseBoolean('sync', true);
  const expectedHeadOid = getInput('expected-head-oid').toLowerCase();
  const shouldCreateBranch = parseBoolean('create-branch', false);
  const baseInput = getInput('base')
    .trim()
    .replace(/^refs\/heads\//, '');
  // A commit SHA is compared and passed on in lowercase, like "expected-head-oid".
  const lowercaseBase = baseInput.toLowerCase();
  const base = isCommitSha(lowercaseBase) ? lowercaseBase : baseInput;
  const baseProblem = base && !isCommitSha(base) ? branchNameProblem(base) : undefined;
  if (baseProblem !== undefined) {
    throw new Error(
      `Invalid input "base": "${base}" (expected a branch name or a full commit SHA); as a branch name, it ${baseProblem}.`,
    );
  }
  if (base && !shouldCreateBranch) {
    throw new Error('Invalid input "base": it is only used with "create-branch: true".');
  }
  const filePatterns = parseLines(getInput('file-pattern'));
  if (detectChanges === 'none' && filePatterns.length > 0) {
    throw new Error(
      'Invalid input "file-pattern": it filters detected changes and has no effect with "detect-changes: none".',
    );
  }

  return {
    token,
    message,
    owner,
    repo,
    branch,
    workingDirectory,
    additionsList,
    deletionsList,
    detectChanges,
    tags,
    tagType,
    tagMessage,
    ifNoChanges,
    sync,
    expectedHeadOid,
    shouldCreateBranch,
    base,
    filePatterns,
  };
}

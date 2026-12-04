import { env } from 'node:process';

import { getInput } from '@actions/core';

import type { ParsedActionInputs } from './platform-check.types.js';

/**
 * Valid logins: letters, digits, and single hyphens, optionally with the
 * `[bot]` suffix of bot users.
 */
const LOGIN_PATTERN = /^[\da-z]+(?:-[\da-z]+)*(?:\[bot\])?$/i;

/**
 * Parses a boolean input.
 *
 * @param name - The input name.
 * @param defaultValue - The value to use if the input is empty.
 * @returns The parsed boolean.
 * @throws {Error} if the input is not `true` or `false`.
 */
function parseBoolean(name: string, defaultValue: boolean): boolean {
  const value = getInput(name).toLowerCase();
  if (value === '') {
    return defaultValue;
  }
  if (value !== 'true' && value !== 'false') {
    throw new Error(`Invalid input "${name}": "${value}" (expected "true" or "false").`);
  }
  return value === 'true';
}

/**
 * Parses the repository of the workflow run into owner and repository name.
 *
 * @returns The owner and repository name.
 * @throws {Error} if `GITHUB_REPOSITORY` is not in the format `owner/repo`.
 */
function parseRepository(): { owner: string; repo: string } {
  const repository = env.GITHUB_REPOSITORY ?? '';
  const match = /^([\w.-]+)\/([\w.-]+)$/.exec(repository);
  if (!match) {
    throw new Error(`Invalid GITHUB_REPOSITORY: "${repository}" (expected "owner/repo").`);
  }
  return { owner: match[1], repo: match[2] };
}

/**
 * Parses the action inputs from GitHub Actions.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if an input is missing or invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  const workingDirectory = getInput('working-directory') || '.';
  const config = getInput('config');
  const issue = parseBoolean('issue', true);
  const failOnFindings = parseBoolean('fail-on-findings', false);
  if (!issue) {
    return {
      workingDirectory,
      config,
      token: '',
      owner: '',
      repo: '',
      issue,
      issueTitle: '',
      issueAuthor: '',
      issueLabel: '',
      issueNote: '',
      failOnFindings,
    };
  }

  const token = getInput('token', { required: true });
  const { owner, repo } = parseRepository();
  const issueTitle = getInput('issue-title') || 'Platform check findings';
  const issueAuthor = getInput('issue-author') || 'github-actions[bot]';
  if (!LOGIN_PATTERN.test(issueAuthor)) {
    throw new Error(
      `Invalid input "issue-author": "${issueAuthor}" (expected a login, like "github-actions[bot]" or "my-app[bot]").`,
    );
  }
  const issueLabel = getInput('issue-label');
  if (issueLabel.includes(',')) {
    // The issues API reads a comma as a separator of several labels.
    throw new Error(`Invalid input "issue-label": "${issueLabel}" (a label with a comma cannot be searched for).`);
  }
  const issueNote = getInput('issue-note');
  return {
    workingDirectory,
    config,
    token,
    owner,
    repo,
    issue,
    issueTitle,
    issueAuthor,
    issueLabel,
    issueNote,
    failOnFindings,
  };
}

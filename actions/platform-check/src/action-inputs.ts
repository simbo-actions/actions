import { getInput } from '@actions/core';
import { parseBoolean, parseRepository } from '@simbo/github-actions-utils';

import type { ParsedActionInputs } from './platform-check.types.js';

/**
 * Valid logins: letters, digits, and single hyphens, optionally with the
 * `[bot]` suffix of bot users.
 */
const LOGIN_PATTERN = /^[\da-z]+(?:-[\da-z]+)*(?:\[bot\])?$/i;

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

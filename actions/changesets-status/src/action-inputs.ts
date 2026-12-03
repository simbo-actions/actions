import { getInput } from '@actions/core';
import { parseBoolean } from '@simbo/github-actions-utils';

import type { ParsedActionInputs } from './changesets-status.types.js';

/**
 * Parses the action inputs from GitHub Actions.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if an input is invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  const workingDirectory = getInput('working-directory') || '.';
  const since = getInput('since') || undefined;
  const failOnProblems = parseBoolean('fail-on-problems', true);
  return { workingDirectory, since, failOnProblems };
}

import { getInput, getMultilineInput } from '@actions/core';
import { parseBoolean, parseOption } from '@simbo/github-actions-utils';

import { REQUIRE_MODES } from './changesets-required-constants.js';
import type { ParsedActionInputs, RequireMode } from './changesets-required.types.js';

/**
 * Parses the action inputs from GitHub Actions.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if an input is invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  const workingDirectory = getInput('working-directory') || '.';
  const base = getInput('base');
  const require = parseOption<RequireMode>('require', REQUIRE_MODES, 'changed-packages');
  const exemptAuthors = getMultilineInput('exempt-authors');
  const exemptLabels = getMultilineInput('exempt-labels');
  const allowEmpty = parseBoolean('allow-empty', false);
  const failOnUnsatisfied = parseBoolean('fail-on-unsatisfied', true);
  return { workingDirectory, base, require, exemptAuthors, exemptLabels, allowEmpty, failOnUnsatisfied };
}

import { getInput, getMultilineInput } from '@actions/core';
import { parseBoolean, parseOption } from '@simbo/github-actions-utils';

import { REQUIRE_MODES } from './changesets-policy-constants.js';
import type { ParsedActionInputs, RequireMode } from './changesets-policy.types.js';

/**
 * Parses the action inputs from GitHub Actions.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if an input is invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  return {
    workingDirectory: getInput('working-directory') || '.',
    base: getInput('base'),
    require: parseOption<RequireMode>('require', REQUIRE_MODES, 'changed-packages'),
    exemptAuthors: getMultilineInput('exempt-authors'),
    exemptLabels: getMultilineInput('exempt-labels'),
    allowEmpty: parseBoolean('allow-empty', false),
    allowChanged: parseBoolean('allow-changed', false),
    forbidConsumed: parseBoolean('forbid-consumed', true),
    releasedBranches: getMultilineInput('released-branches'),
    failOnViolations: parseBoolean('fail-on-violations', true),
  };
}

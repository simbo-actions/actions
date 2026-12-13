import { getInput } from '@actions/core';
import type { ConsumedChangesetMatch } from '@simbo/changesets-utils';
import { parseBoolean, parseList, parseOption } from '@simbo/github-actions-utils';

import { CONSUMED_MATCHES, REQUIRE_MODES } from './changesets-policy-constants.js';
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
    exemptAuthors: parseList('exempt-authors'),
    exemptLabels: parseList('exempt-labels'),
    allowEmpty: parseBoolean('allow-empty', false),
    allowChanged: parseBoolean('allow-changed', false),
    forbidConsumed: parseBoolean('forbid-consumed', true),
    consumedMatch: parseOption<ConsumedChangesetMatch>('consumed-match', CONSUMED_MATCHES, 'contents'),
    releasedBranches: parseList('released-branches'),
    failOnViolations: parseBoolean('fail-on-violations', true),
  };
}

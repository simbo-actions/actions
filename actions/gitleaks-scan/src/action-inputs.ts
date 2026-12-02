import { getInput } from '@actions/core';
import { parseBoolean, parseOption } from '@simbo/github-actions-utils';

import { SCOPES } from './gitleaks-scan-constants.js';
import type { ParsedActionInputs, Scope } from './gitleaks-scan.types.js';

/**
 * Parses the action inputs from GitHub Actions.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if an input is invalid, or "log-opts" is combined with the scope "files".
 */
export function parseActionInputs(): ParsedActionInputs {
  const workingDirectory = getInput('working-directory') || '.';
  const scope = parseOption<Scope>('scope', SCOPES, 'auto');
  const logOpts = getInput('log-opts');
  if (logOpts && scope === 'files') {
    throw new Error('Invalid input "log-opts": it selects commits and cannot be combined with the scope "files".');
  }
  const config = getInput('config');
  const baselinePath = getInput('baseline-path');
  const failOnFindings = parseBoolean('fail-on-findings', true);
  return { workingDirectory, scope, logOpts, config, baselinePath, failOnFindings };
}

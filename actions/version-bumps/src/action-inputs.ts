import { getInput } from '@actions/core';
import { parseBoolean } from '@simbo/github-actions-utils';

import { DEFAULT_BASE, DEFAULT_TAG_FORMAT } from './version-bumps-constants.js';
import type { ParsedActionInputs } from './version-bumps.types.js';

/**
 * Parses the action inputs from GitHub Actions.
 *
 * The tag template and the base are validated when they are used, so that the
 * messages can name what they apply to.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if a boolean input is invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  const base = getInput('base') || DEFAULT_BASE;
  const tagFormat = getInput('tag-format') || DEFAULT_TAG_FORMAT;
  const workingDirectory = getInput('working-directory') || '.';
  const includeRoot = parseBoolean('include-root', false);
  const includePrivate = parseBoolean('include-private', true);
  const allowPrerelease = parseBoolean('allow-prerelease', false);
  const failOnNone = parseBoolean('fail-on-none', true);
  return { base, tagFormat, workingDirectory, includeRoot, includePrivate, allowPrerelease, failOnNone };
}

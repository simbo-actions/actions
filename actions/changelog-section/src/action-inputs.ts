import { getInput } from '@actions/core';
import type { ChangelogHeadingLevel } from '@simbo/changelog-utils';
import { parseOption } from '@simbo/github-actions-utils';

import { HEADING_LEVELS } from './changelog-section-constants.js';
import type { ParsedActionInputs } from './changelog-section.types.js';

/**
 * Parses the action inputs from GitHub Actions.
 *
 * The version itself is validated when the changelog is searched, by the
 * rules of `@simbo/changelog-utils`.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if "version" is missing or "heading-level" is invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  const version = getInput('version', { required: true });
  const file = getInput('file') || 'CHANGELOG.md';
  const level = parseOption('heading-level', HEADING_LEVELS, 'auto');
  const headingLevel = level === 'auto' ? level : (Number(level) as ChangelogHeadingLevel);
  return { version, file, headingLevel };
}

import { getInput } from '@actions/core';
import { parseBoolean } from '@simbo/github-actions-utils';

import { DEFAULT_TAG_FORMAT } from './parse-release-tag-constants.js';
import type { ParsedActionInputs } from './parse-release-tag.types.js';

/**
 * Parses the action inputs from GitHub Actions.
 *
 * The tag and the template are validated when the tag is parsed, so that the
 * messages can name both.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if "allow-prerelease" is not a boolean.
 */
export function parseActionInputs(): ParsedActionInputs {
  const tag = getInput('tag');
  const tagFormat = getInput('tag-format') || DEFAULT_TAG_FORMAT;
  const allowPrerelease = parseBoolean('allow-prerelease', false);
  return { tag, tagFormat, allowPrerelease };
}

import type { ParsedReleaseTag } from '@simbo/release-tag';

import type { ActionOutputs } from './parse-release-tag.types.js';

/**
 * Numeric prerelease identifiers, like `0` in `1.2.3-0` or `1` in `1.2.3-1.beta`.
 */
const NUMERIC_IDENTIFIER = /^\d+$/;

/**
 * Gets the prerelease identifier that names the release channel, as used for
 * `npm publish --tag`.
 *
 * @param prerelease - The prerelease identifiers, like `beta.1`, or `undefined`.
 * @returns The first identifier if it is not numeric, like `beta`; otherwise an empty string.
 */
export function getPrereleaseId(prerelease: string | undefined): string {
  const [first = ''] = prerelease?.split('.') ?? [];
  return NUMERIC_IDENTIFIER.test(first) ? '' : first;
}

/**
 * Converts a parsed tag into the outputs of the action. Parts that the tag
 * does not contain become empty strings.
 *
 * @param parsed - The parsed tag.
 * @returns The outputs, by output name.
 */
export function toOutputs(parsed: ParsedReleaseTag): ActionOutputs {
  return {
    tag: parsed.tag,
    version: parsed.version,
    major: String(parsed.major),
    minor: String(parsed.minor),
    patch: String(parsed.patch),
    prerelease: parsed.prerelease ?? '',
    'prerelease-id': getPrereleaseId(parsed.prerelease),
    'is-prerelease': String(parsed.isPrerelease),
    build: parsed.build ?? '',
    name: parsed.name ?? '',
    slug: parsed.slug ?? '',
    dir: parsed.dir ?? '',
  };
}

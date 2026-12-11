import type { ParsedReleaseTag } from '@simbo/release-tag';

import type { ActionOutputs } from './parse-release-tag.types.js';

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
    'prerelease-id': parsed.prereleaseId ?? '',
    'is-prerelease': String(parsed.isPrerelease),
    build: parsed.build ?? '',
    name: parsed.name ?? '',
    slug: parsed.slug ?? '',
    dir: parsed.dir ?? '',
  };
}

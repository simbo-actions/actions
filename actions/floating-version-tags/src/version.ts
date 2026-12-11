import { compareVersions, parseVersion, type ComparableVersion, type ParsedVersion } from '@simbo/release-tag';

import type { FloatingTag, TagNaming, Version } from './floating-version-tags.types.js';

/**
 * Gets the part of a tag name before the version numbers.
 *
 * @param naming - How version tags are named.
 * @returns For example `v` or `my-package/v`.
 */
export function versionPrefix(naming: TagNaming): string {
  return `${naming.prefix}${naming.vPrefix ? 'v' : ''}`;
}

/**
 * Parses the version of a tag with the prefix of the naming.
 *
 * @param tag - The tag name.
 * @param naming - How version tags are named.
 * @returns The version, or `undefined` if the tag is not a version tag of the naming.
 */
function parseTagVersion(tag: string, naming: TagNaming): ParsedVersion | undefined {
  const prefix = versionPrefix(naming);
  if (!tag.startsWith(prefix)) {
    return undefined;
  }
  try {
    return parseVersion(tag.slice(prefix.length));
  } catch {
    return undefined;
  }
}

/**
 * Parses a stable version tag.
 *
 * @param tag - The tag name.
 * @param naming - How version tags are named.
 * @returns The version, or `undefined` if the tag is not a stable version tag.
 */
export function parseVersionTag(tag: string, naming: TagNaming): Version | undefined {
  const parsed = parseTagVersion(tag, naming);
  return parsed && !parsed.isPrerelease && parsed.build === undefined
    ? { tag, major: parsed.major, minor: parsed.minor, patch: parsed.patch }
    : undefined;
}

/**
 * Parses the release tag input.
 *
 * @param tag - The tag name.
 * @param naming - How version tags are named.
 * @returns The version.
 * @throws {Error} if the tag is a prerelease or not a version tag of the naming.
 */
export function parseReleaseTag(tag: string, naming: TagNaming): Version {
  const version = parseVersionTag(tag, naming);
  if (version) {
    return version;
  }
  if (parseTagVersion(tag, naming)) {
    throw new Error(
      `Invalid input "tag": "${tag}" is a prerelease or has build metadata; floating tags never point to it.`,
    );
  }
  throw new Error(`Invalid input "tag": "${tag}" (expected a version tag like "${versionPrefix(naming)}1.2.3").`);
}

/**
 * Finds the highest version.
 *
 * @param first - A version.
 * @param others - More versions.
 * @returns The highest version.
 */
export function highestVersion(first: Version, others: Version[]): Version {
  // Version tags are stable, so they have no prerelease to compare.
  const stable = (version: Version): ComparableVersion => ({ ...version, prerelease: undefined });
  return others.reduce(
    (highest, version) => (compareVersions(stable(version), stable(highest)) > 0 ? version : highest),
    first,
  );
}

/**
 * Gets the floating tags to move for a release.
 *
 * @param release - The released version.
 * @param options - Which floating tags to move, and how they are named.
 * @param options.naming - How version tags are named.
 * @param options.major - Whether to move `vX`.
 * @param options.minor - Whether to move `vX.Y`.
 * @param options.latest - Whether to move `latest`.
 * @returns The floating tags.
 */
export function getFloatingTags(
  release: Version,
  options: { naming: TagNaming; major: boolean; minor: boolean; latest: boolean },
): FloatingTag[] {
  const prefix = versionPrefix(options.naming);
  const tags: FloatingTag[] = [];
  if (options.major) {
    tags.push({
      name: `${prefix}${release.major}`,
      line: `major version ${release.major}`,
      includes: ({ major }) => major === release.major,
    });
  }
  if (options.minor) {
    tags.push({
      name: `${prefix}${release.major}.${release.minor}`,
      line: `version ${release.major}.${release.minor}`,
      includes: ({ major, minor }) => major === release.major && minor === release.minor,
    });
  }
  if (options.latest) {
    tags.push({ name: `${options.naming.prefix}latest`, line: '', includes: () => true });
  }
  return tags;
}

/**
 * Gets the message of an annotated floating tag.
 *
 * @param floating - The floating tag.
 * @param release - The released version it points to.
 * @returns For example `v1 → v1.4.2 (latest stable release of major version 1)`.
 */
export function tagMessage(floating: FloatingTag, release: Version): string {
  return `${floating.name} → ${release.tag} (latest stable release${floating.line ? ` of ${floating.line}` : ''})`;
}

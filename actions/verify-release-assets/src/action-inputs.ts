import { getInput } from '@actions/core';
import { assertRefName, parseRef } from '@simbo/git-refs';
import { parseBoolean, parseList, parseRepository } from '@simbo/github-actions-utils';
import { isPlainFileName } from '@simbo/sha256sums';

import type { ParsedActionInputs } from './verify-release-assets.types.js';

/**
 * Parses the input `tag`: removes a leading `refs/tags/` and checks the name.
 *
 * @returns The tag name.
 * @throws {Error} if the tag is empty, another kind of ref, or not a valid tag name.
 */
function parseTag(): string {
  const value = getInput('tag').trim();
  if (!value) {
    throw new Error('Invalid input "tag": the tag is empty. Pass the tag of the release with the input "tag".');
  }
  const ref = parseRef(value);
  if (ref && ref.type !== 'tag') {
    throw new Error(`Invalid input "tag": "${value}" is not a tag (expected a tag like "v1.2.3").`);
  }
  const tag = ref?.name ?? value;
  try {
    assertRefName(tag, { tag: true });
  } catch (error) {
    throw new Error(`Invalid input "tag": "${tag}" is not a valid tag name.`, { cause: error });
  }
  return tag;
}

/**
 * Parses the input `checksums-file`.
 *
 * @returns The asset name, or an empty string if the check is off.
 * @throws {Error} if the name contains a directory.
 */
function parseChecksumsFile(): string {
  const value = getInput('checksums-file').trim();
  if (value && !isPlainFileName(value)) {
    throw new Error(`Invalid input "checksums-file": "${value}" (expected the name of an asset, without a directory).`);
  }
  return value;
}

/**
 * Parses the input `expected-release-id`.
 *
 * @returns The release ID, or `undefined` if the input is empty.
 * @throws {Error} if the input is not a positive integer.
 */
function parseExpectedReleaseId(): number | undefined {
  const value = getInput('expected-release-id').trim();
  if (!value) {
    return undefined;
  }
  const id = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) {
    throw new Error(`Invalid input "expected-release-id": "${value}" (expected a release ID like 123456).`);
  }
  return id;
}

/**
 * Parses the action inputs from GitHub Actions.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if an input is missing or invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  const token = getInput('token', { required: true });
  const repository = parseRepository();
  const tag = parseTag();
  const assetPatterns = parseList('assets');
  const directory = getInput('directory').trim();
  const checksumsFile = parseChecksumsFile();
  const allowPrerelease = parseBoolean('allow-prerelease', false);
  const expectedReleaseId = parseExpectedReleaseId();
  const requireImmutable = parseBoolean('require-immutable', false);
  return {
    token,
    repository,
    tag,
    assetPatterns,
    directory,
    checksumsFile,
    allowPrerelease,
    expectedReleaseId,
    requireImmutable,
  };
}

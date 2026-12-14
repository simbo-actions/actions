import { getInput } from '@actions/core';
import { getPackageArchiveName } from '@simbo/package-json';
import { formatTag, parseVersion } from '@simbo/release-tag';
import { isPlainFileName } from '@simbo/sha256sums';

import type { ParsedActionInputs } from './verify-package-archive.types.js';

/**
 * Reads a required input.
 *
 * @param name - The input name.
 * @param example - An example value for the error message.
 * @returns The trimmed value.
 * @throws {Error} if the input is empty.
 */
function parseRequired(name: string, example: string): string {
  const value = getInput(name).trim();
  if (!value) {
    throw new Error(`Invalid input "${name}": the input is empty (expected a value like "${example}").`);
  }
  return value;
}

/**
 * Parses the input `name`: a package name in lowercase, optionally with scope.
 *
 * @returns The package name.
 * @throws {Error} if the input is empty or not a valid package name.
 */
function parseName(): string {
  const value = parseRequired('name', '@scope/name');
  try {
    // Validates the name by the rules of parse-release-tag; a template needs a version.
    formatTag('{name}@{version}', { name: value, version: '0.0.0' });
  } catch (error) {
    throw new Error(
      `Invalid input "name": "${value}" is not a package name (expected lowercase letters, digits, ".", "_", and "-", optionally with a scope, like "@scope/name").`,
      { cause: error },
    );
  }
  return value;
}

/**
 * Parses the input `version`: a strict SemVer version without prefix.
 *
 * @returns The version.
 * @throws {Error} if the input is empty or not a valid version.
 */
function parseVersionInput(): string {
  const value = parseRequired('version', '1.2.3');
  try {
    parseVersion(value);
  } catch (error) {
    const hint = /^v/iu.test(value)
      ? ' Remove the leading "v", or pass the output "version" of parse-release-tag.'
      : '';
    throw new Error(
      `Invalid input "version": "${value}" is not a SemVer version (expected a value like "1.2.3").${hint}`,
      {
        cause: error,
      },
    );
  }
  return value;
}

/**
 * Parses the input `archive`, or derives the archive name from name and
 * version as `pnpm pack` does.
 *
 * @param name - The expected package name.
 * @param version - The expected package version.
 * @returns The archive name and whether it was derived.
 * @throws {Error} if the input is not a plain file name ending with `.tgz`.
 */
function parseArchive(name: string, version: string): { archive: string; archiveDerived: boolean } {
  const value = getInput('archive').trim();
  if (!value) {
    return { archive: getPackageArchiveName({ name, version }), archiveDerived: true };
  }
  if (!isPlainFileName(value) || !value.endsWith('.tgz') || /\s/u.test(value)) {
    throw new Error(
      `Invalid input "archive": "${value}" (expected a file name without directory, ending with ".tgz", like "name-1.2.3.tgz").`,
    );
  }
  return { archive: value, archiveDerived: false };
}

/**
 * Parses the action inputs from GitHub Actions.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if an input is missing or invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  const directory = getInput('directory').trim();
  if (!directory) {
    throw new Error(
      'Invalid input "directory": the input is empty. Pass the directory with the archive and its SHA256SUMS.',
    );
  }
  const name = parseName();
  const version = parseVersionInput();
  return { directory, name, version, ...parseArchive(name, version) };
}

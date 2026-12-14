import { getInput } from '@actions/core';
import { getPackageArchiveName } from '@simbo/package-json';
import { isPlainFileName } from '@simbo/sha256sums';

import type { ParsedActionInputs } from './verify-package-archive.types.js';

/**
 * Reads a required input that must not contain whitespace.
 *
 * @param name - The input name.
 * @param example - An example value for the error message.
 * @returns The trimmed value.
 * @throws {Error} if the input is empty or contains whitespace.
 */
function parseToken(name: string, example: string): string {
  const value = getInput(name).trim();
  if (!value) {
    throw new Error(`Invalid input "${name}": the input is empty (expected a value like "${example}").`);
  }
  if (/\s/u.test(value)) {
    throw new Error(`Invalid input "${name}": "${value}" contains whitespace (expected a value like "${example}").`);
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
  const name = parseToken('name', '@scope/name');
  const version = parseToken('version', '1.2.3');
  return { directory, name, version, ...parseArchive(name, version) };
}

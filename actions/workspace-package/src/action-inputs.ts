import { posix } from 'node:path';

import { getInput } from '@actions/core';
import { parseBoolean } from '@simbo/github-actions-utils';
import { parseVersion } from '@simbo/release-tag';

import type { DirSelector, ParsedActionInputs } from './workspace-package.types.js';

/**
 * Parses the action inputs from GitHub Actions.
 *
 * Empty inputs count as not given, so that an empty output of another step,
 * such as `dir` of a template without `{dir}`, needs no condition.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if "slug", "dir", "expect-version", or "include-root" is invalid.
 */
export function parseActionInputs(): ParsedActionInputs {
  const name = getInput('name') || undefined;
  const slug = parseSlug(getInput('slug'));
  const dir = parseDir(getInput('dir'));
  const expectVersion = parseExpectVersion(getInput('expect-version'));
  const workingDirectory = getInput('working-directory') || '.';
  const includeRoot = parseBoolean('include-root', false);
  return { selectors: { name, slug, dir }, expectVersion, workingDirectory, includeRoot };
}

/**
 * Parses the input "slug".
 *
 * @param input - The input, trimmed.
 * @returns The slug, or `undefined` if empty.
 * @throws {Error} if the slug contains a `/`.
 */
function parseSlug(input: string): string | undefined {
  if (input === '') return undefined;
  if (input.includes('/')) {
    throw new Error(`Invalid input "slug": "${input}" contains "/"; pass the name without scope, or use "name".`);
  }
  return input;
}

/**
 * Parses the input "dir": a folder name, or with a `/` a path relative to the
 * root.
 *
 * @param input - The input, trimmed.
 * @returns The selector, or `undefined` if empty.
 * @throws {Error} if the path is absolute, leaves the root, or is the root itself.
 */
function parseDir(input: string): DirSelector | undefined {
  if (input === '') return undefined;
  if (!input.includes('/')) {
    if (input === '.' || input === '..') {
      throw new Error(
        `Invalid input "dir": "${input}" is no folder name. Pass the folder name or path of a package; select the root package by "name" with "include-root: true".`,
      );
    }
    return { kind: 'folder', value: input, input };
  }
  if (posix.isAbsolute(input)) {
    throw new Error(
      `Invalid input "dir": "${input}" is absolute; pass a path relative to the root, like "packages/name".`,
    );
  }
  const value = posix.normalize(input).replace(/\/+$/, '');
  if (value === '..' || value.startsWith('../')) {
    throw new Error(`Invalid input "dir": "${input}" leaves the root.`);
  }
  if (value === '.' || value === '') {
    throw new Error(
      `Invalid input "dir": "${input}" is the root; select the root package by "name" with "include-root: true".`,
    );
  }
  return { kind: 'path', value, input };
}

/**
 * Parses the input "expect-version"; a leading `v` is ignored.
 *
 * @param input - The input, trimmed.
 * @returns The version without `v`, or `undefined` if empty.
 * @throws {Error} if the version is not a SemVer 2.0.0 version.
 */
function parseExpectVersion(input: string): string | undefined {
  if (input === '') return undefined;
  const version = input.replace(/^v/, '');
  try {
    parseVersion(version);
  } catch (error) {
    throw new Error(`Invalid input "expect-version": "${input}" is not a SemVer 2.0.0 version like "1.2.3".`, {
      cause: error,
    });
  }
  return version;
}

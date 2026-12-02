import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { getInput } from '@actions/core';
import { parseBoolean, parseRepository } from '@simbo/github-actions-utils';

import { IF_RELEASED_OPTIONS, MAKE_LATEST_OPTIONS } from './staged-release-constants.js';
import type { IfReleasedOption, MakeLatestOption, ParsedActionInputs } from './staged-release.types.js';

/**
 * Reads the release notes from `body` or `body-file`.
 *
 * @param workingDirectory - The directory relative paths are resolved against.
 * @returns The release notes.
 * @throws {Error} if both inputs are set or the file cannot be read.
 */
async function parseBody(workingDirectory: string): Promise<string> {
  const body = getInput('body');
  const bodyFile = getInput('body-file');
  if (body && bodyFile) {
    throw new Error('Use either "body" or "body-file", not both.');
  }
  if (!bodyFile) {
    return body;
  }
  try {
    return await readFile(resolve(workingDirectory, bodyFile), 'utf8');
  } catch (error) {
    throw new Error(`Cannot read "body-file": ${bodyFile}`, { cause: error });
  }
}

/**
 * Parses the action inputs from GitHub Actions.
 *
 * @returns The parsed action inputs.
 * @throws {Error} if an input is missing or invalid.
 */
export async function parseActionInputs(): Promise<ParsedActionInputs> {
  const token = getInput('token', { required: true });
  const { owner, repo } = parseRepository();
  const tag = getInput('tag', { required: true }).trim();
  const name = getInput('name') || tag;
  const workingDirectory = getInput('working-directory') || '.';
  const body = await parseBody(workingDirectory);
  const assetPatterns = getInput('assets')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
  const makeLatest = (getInput('make-latest') || 'true').toLowerCase();
  if (!(MAKE_LATEST_OPTIONS as readonly string[]).includes(makeLatest)) {
    throw new Error(
      `Invalid input "make-latest": "${makeLatest}" (expected one of: ${MAKE_LATEST_OPTIONS.join(', ')}).`,
    );
  }
  const prerelease = parseBoolean('prerelease', false);
  const publish = parseBoolean('publish', true);
  const ifReleased = (getInput('if-released') || 'error').toLowerCase();
  if (!(IF_RELEASED_OPTIONS as readonly string[]).includes(ifReleased)) {
    throw new Error(
      `Invalid input "if-released": "${ifReleased}" (expected one of: ${IF_RELEASED_OPTIONS.join(', ')}).`,
    );
  }

  const generateReleaseNotes = parseBoolean('generate-release-notes', false);
  const discussionCategory = getInput('discussion-category').trim();
  return {
    token,
    owner,
    repo,
    tag,
    name,
    body,
    assetPatterns,
    workingDirectory,
    makeLatest: makeLatest as MakeLatestOption,
    prerelease,
    publish,
    ifReleased: ifReleased as IfReleasedOption,
    generateReleaseNotes,
    discussionCategory,
  };
}

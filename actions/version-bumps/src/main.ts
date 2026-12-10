import { info, setOutput } from '@actions/core';
import { plural } from '@simbo/plural';
import { parseTagTemplate, TagTemplateError } from '@simbo/release-tag';

import { parseActionInputs } from './action-inputs.js';
import { findBumps } from './find-bumps.js';
import { findPackages, findRepository } from './find-packages.js';
import { resolveBase } from './resolve-base.js';
import { writeSummary } from './summary.js';
import { SHORT_SHA_LENGTH } from './version-bumps-constants.js';

/**
 * Main entry point for the version-bumps action.
 *
 * Finds the packages, compares their versions with the base, builds the tags
 * of the bumped ones, sets the outputs, and writes the summary.
 *
 * @throws {Error} if an input is invalid, a package cannot be read, a version is invalid or went down, a tag cannot be built or is not unique, or no package is bumped and "fail-on-none" is true.
 */
export async function main(): Promise<void> {
  const inputs = parseActionInputs();
  let template;
  try {
    template = parseTagTemplate(inputs.tagFormat);
  } catch (error) {
    if (!(error instanceof TagTemplateError)) throw error;
    throw new Error(`Invalid input "tag-format": ${error.message}`, { cause: error });
  }

  const repository = await findRepository(inputs.workingDirectory);
  const sha = await resolveBase(inputs.base, repository.workingDir);
  const { packages } = await findPackages(repository, { includeRoot: inputs.includeRoot });
  const result = await findBumps(packages, {
    sha,
    template,
    includePrivate: inputs.includePrivate,
    allowPrerelease: inputs.allowPrerelease,
  });

  setOutput('packages', JSON.stringify(result.bumps));
  setOutput('tags', result.bumps.map(({ tag }) => tag).join(' '));
  setOutput('count', String(result.bumps.length));
  setOutput('base-sha', sha);
  const shortSha = sha.slice(0, SHORT_SHA_LENGTH);

  info(`${plural(result.bumps.length, 'package')} bumped since "${inputs.base}" (${shortSha}).`);
  await writeSummary(result, { base: inputs.base, sha, failOnNone: inputs.failOnNone });

  if (result.bumps.length === 0 && inputs.failOnNone) {
    throw new Error(
      `No package has a different version than "${inputs.base}" (${shortSha}). Bump the versions first, for example with "changeset version", or set "fail-on-none: false".`,
    );
  }
}

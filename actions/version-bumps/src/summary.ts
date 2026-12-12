import { summary } from '@actions/core';
import { code, escapeHtml, headerRow, statusLine } from '@simbo/github-actions-report';
import { plural } from '@simbo/plural';

import { SHORT_SHA_LENGTH } from './version-bumps-constants.js';
import type { VersionBumps } from './version-bumps.types.js';

/**
 * The heading of the job summary.
 */
const HEADING = '🔖 Version Bumps';

/**
 * Writes the bumped packages to the job summary: a status line, a table of the
 * bumps, and the private packages left out.
 *
 * @param result - The bumps and the private packages left out.
 * @param params - The base as given, its commit, and whether no bump fails the action.
 * @param params.base - The base as given.
 * @param params.sha - The commit of the base.
 * @param params.failOnNone - Whether no bump fails the action.
 */
export async function writeSummary(
  result: VersionBumps,
  params: { base: string; sha: string; failOnNone: boolean },
): Promise<void> {
  const since = `since ${code(params.base)} (${code(params.sha.slice(0, SHORT_SHA_LENGTH))})`;
  summary.addHeading(HEADING, 2);

  if (result.bumps.length === 0) {
    summary.addRaw(statusLine(params.failOnNone ? 'failure' : 'info', `No package bumped ${since}.`), true);
  } else {
    summary
      .addRaw(statusLine('success', `${plural(result.bumps.length, 'package')} bumped ${since}.`), true)
      .addTable([
        headerRow('Package', 'Path', 'Version', 'Tag'),
        ...result.bumps.map(bump => [
          `${code(bump.name)}${bump.private ? ' (private)' : ''}`,
          code(bump.path),
          `${bump.previousVersion === null ? 'new' : escapeHtml(bump.previousVersion)} → ${escapeHtml(bump.version)}`,
          code(bump.tag),
        ]),
      ]);
  }

  if (result.excludedPrivate.length > 0) {
    summary.addRaw(
      `<sub>Not counted (private): ${result.excludedPrivate.map(name => code(name)).join(', ')}</sub>`,
      true,
    );
  }
  await summary.write();
}

/**
 * Writes a failure to the job summary.
 *
 * @param message - The message of the failure.
 */
export async function writeFailureSummary(message: string): Promise<void> {
  await summary
    .addHeading(HEADING, 2)
    .addRaw(statusLine('failure', escapeHtml(message)), true)
    .write();
}

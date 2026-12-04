import { summary } from '@actions/core';
import { plural } from '@simbo/plural';
import escapeHtml from 'escape-html';

import { SHORT_SHA_LENGTH } from './version-bumps-constants.js';
import type { VersionBumps } from './version-bumps.types.js';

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
  const since = `since <code>${escapeHtml(params.base)}</code> (<code>${params.sha.slice(0, SHORT_SHA_LENGTH)}</code>)`;
  summary.addHeading('🔖 Version Bumps', 2);

  if (result.bumps.length === 0) {
    summary.addRaw(`${params.failOnNone ? '❌' : 'ℹ️'} No package bumped ${since}.`, true);
  } else {
    summary.addRaw(`✅ ${plural(result.bumps.length, 'package')} bumped ${since}.`, true).addTable([
      [
        { data: 'Package', header: true },
        { data: 'Path', header: true },
        { data: 'Version', header: true },
        { data: 'Tag', header: true },
      ],
      ...result.bumps.map(bump => [
        `<code>${escapeHtml(bump.name)}</code>${bump.private ? ' (private)' : ''}`,
        `<code>${escapeHtml(bump.path)}</code>`,
        `${bump.previousVersion === null ? 'new' : escapeHtml(bump.previousVersion)} → ${escapeHtml(bump.version)}`,
        `<code>${escapeHtml(bump.tag)}</code>`,
      ]),
    ]);
  }

  if (result.excludedPrivate.length > 0) {
    summary.addRaw(
      `<sub>Not counted (private): ${result.excludedPrivate.map(name => `<code>${escapeHtml(name)}</code>`).join(', ')}</sub>`,
      true,
    );
  }
  await summary.write();
}

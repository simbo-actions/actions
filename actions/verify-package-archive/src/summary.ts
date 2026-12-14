import { basename } from 'node:path';

import { summary } from '@actions/core';
import { code, escapeHtml, headerRow, statusLine } from '@simbo/github-actions-report';

import type { ActionOutputs } from './verify-package-archive.types.js';

/**
 * Writes the verified archive to the job summary: a status line with the
 * package, and a table with the archive and its digest.
 *
 * @param outputs - The outputs of the action.
 */
export async function writeSummary(outputs: ActionOutputs): Promise<void> {
  const label = outputs.private === 'true' ? ' · private' : '';
  const status = statusLine('success', `Verified ${code(outputs.name)} ${escapeHtml(outputs.version)}${label}`);
  await summary
    .addHeading('📦 Verify Package Archive', 2)
    .addRaw(status, true)
    .addTable([headerRow('Archive', 'SHA-256'), [escapeHtml(basename(outputs.archive)), code(outputs.digest)]])
    .write();
}

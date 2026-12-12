import { summary } from '@actions/core';
import { code, escapeHtml, headerRow, statusLine } from '@simbo/github-actions-report';

import type { ActionOutputs } from './parse-release-tag.types.js';

/**
 * The outputs shown in the table of the summary, in this order.
 */
const PARTS = ['name', 'slug', 'dir', 'version', 'prerelease', 'build'] as const;

/**
 * Writes the parsed tag to the job summary: a status line and a table of the
 * parts that are not empty.
 *
 * @param outputs - The outputs of the action.
 */
export async function writeSummary(outputs: ActionOutputs): Promise<void> {
  const kind = outputs['is-prerelease'] === 'true' ? 'prerelease' : 'version';
  const tag = code(outputs.tag);
  const version = escapeHtml(outputs.version);
  const pkg = outputs.name || outputs.slug || outputs.dir;
  const of = pkg ? ` of ${code(pkg)}` : '';
  await summary
    .addHeading('🏷️ Parse Release Tag', 2)
    .addRaw(statusLine('success', `${tag}: ${kind} ${version}${of}`), true)
    .addTable([
      headerRow('Part', 'Value'),
      ...PARTS.filter(part => outputs[part] !== '').map(part => [part, code(outputs[part])]),
    ])
    .write();
}

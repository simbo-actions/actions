import { summary } from '@actions/core';
import escapeHtml from 'escape-html';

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
  const tag = `<code>${escapeHtml(outputs.tag)}</code>`;
  const version = escapeHtml(outputs.version);
  const pkg = outputs.name || outputs.slug || outputs.dir;
  const of = pkg ? ` of <code>${escapeHtml(pkg)}</code>` : '';
  await summary
    .addHeading('🏷️ Parse Release Tag', 2)
    .addRaw(`✅ ${tag}: ${kind} ${version}${of}`, true)
    .addTable([
      [
        { data: 'Part', header: true },
        { data: 'Value', header: true },
      ],
      ...PARTS.filter(part => outputs[part] !== '').map(part => [part, `<code>${escapeHtml(outputs[part])}</code>`]),
    ])
    .write();
}

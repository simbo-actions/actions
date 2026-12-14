import { summary } from '@actions/core';
import { code, escapeHtml, formatSize, headerRow, statusLine } from '@simbo/github-actions-report';
import { plural } from '@simbo/plural';

import { SHORT_DIGEST_LENGTH } from './verify-release-assets-constants.js';
import type { VerifiedFile } from './verify-release-assets.types.js';

/**
 * Writes the result to the job summary: the release with its labels, and the
 * verified files.
 *
 * @param params - The summary parameters.
 * @param params.name - The release title.
 * @param params.tag - The tag.
 * @param params.repository - The repository as `owner/repo`.
 * @param params.url - The URL of the release page.
 * @param params.labels - Labels, for example `immutable`.
 * @param params.files - The verified files selected by `assets`, as in the output `files`; the label
 * `checksums from …` names a checksums file that was downloaded only for the check.
 */
export async function writeSummary(params: {
  name: string;
  tag: string;
  repository: string;
  url: string;
  labels: string[];
  files: VerifiedFile[];
}): Promise<void> {
  const link = `<a href="${escapeHtml(params.url)}">${escapeHtml(params.name)}</a>`;
  const labels = params.labels.length > 0 ? ` · ${params.labels.join(' · ')}` : '';
  const status = statusLine(
    'success',
    `Verified ${plural(params.files.length, 'asset')} of ${link} (${code(params.tag)}) in ${escapeHtml(params.repository)}${labels}`,
  );
  summary
    .addHeading('📥 Verify Release Assets', 2)
    .addRaw(status, true)
    .addTable([
      headerRow('Asset', 'Size', 'SHA-256'),
      ...params.files.map(({ name, size, sha256 }) => [
        escapeHtml(name),
        formatSize(size),
        code(`${sha256.slice(0, SHORT_DIGEST_LENGTH)}…`),
      ]),
    ]);
  await summary.write();
}

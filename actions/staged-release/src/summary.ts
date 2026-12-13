import { summary } from '@actions/core';
import { code, escapeHtml, formatSize, headerRow, statusLine } from '@simbo/github-actions-report';

import type { UploadedAsset } from './staged-release.types.js';

/**
 * Writes the result to the job summary: the release with its state, and the
 * uploaded assets.
 *
 * @param params - The summary parameters.
 * @param params.state - Whether the release was published, left as draft, or skipped because it was already released.
 * @param params.name - The release title.
 * @param params.tag - The tag.
 * @param params.url - The URL of the release page.
 * @param params.labels - Additional labels, for example `prerelease`.
 * @param params.assets - The uploaded assets.
 */
export async function writeSummary(params: {
  state: 'published' | 'draft' | 'skipped';
  name: string;
  tag: string;
  url: string;
  labels: string[];
  assets: UploadedAsset[];
}): Promise<void> {
  const link = `<a href="${escapeHtml(params.url)}">${escapeHtml(params.name)}</a>`;
  const tag = code(params.tag);
  const labels = params.labels.length > 0 ? ` · ${params.labels.join(' · ')}` : '';
  const status = {
    published: statusLine('success', `Published ${link} for ${tag}${labels}`),
    draft: statusLine({ icon: '📝' }, `Draft ${link} for ${tag}${labels}, not published`),
    skipped: statusLine('info', `${tag} is already released: ${link}; nothing changed`),
  }[params.state];
  summary.addHeading('📦 Staged Release', 2).addRaw(status, true);
  if (params.assets.length > 0) {
    summary.addTable([
      headerRow('Asset', 'Size'),
      ...params.assets.map(({ name, size, url }) => [
        `<a href="${escapeHtml(url)}">${escapeHtml(name)}</a>`,
        formatSize(size),
      ]),
    ]);
  }
  await summary.write();
}

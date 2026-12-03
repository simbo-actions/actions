import { summary } from '@actions/core';
import type { ChangelogSection } from '@simbo/changelog-utils';
import escapeHtml from 'escape-html';

/**
 * The heading of the job summary.
 */
const HEADING = '📝 Changelog Section';

/**
 * Writes the found section to the job summary: a status line, the heading and
 * size of the section, and the release notes, rendered as Markdown in a
 * collapsed block.
 *
 * @param section - The found section.
 * @param file - The path of the changelog.
 */
export async function writeSummary(section: ChangelogSection, file: string): Promise<void> {
  const lines = section.body.split('\n').length;
  await summary
    .addHeading(HEADING, 2)
    .addRaw(
      `✅ Found the section of <code>${escapeHtml(section.version)}</code> in <code>${escapeHtml(file)}</code> (line ${section.line}).`,
      true,
    )
    .addTable([
      [
        { data: 'Heading', header: true },
        { data: 'Lines', header: true },
      ],
      [`<code>${escapeHtml(section.heading)}</code>`, String(lines)],
    ])
    .addRaw(`<details><summary>Release notes</summary>\n\n${section.body}\n\n</details>`, true)
    .write();
}

/**
 * Writes a failure to the job summary.
 *
 * @param message - The message of the failure.
 */
export async function writeFailureSummary(message: string): Promise<void> {
  await summary
    .addHeading(HEADING, 2)
    .addRaw(`❌ ${escapeHtml(message)}`, true)
    .write();
}

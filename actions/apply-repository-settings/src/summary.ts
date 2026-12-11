import { summary } from '@actions/core';
import { code, escapeHtml, headerRow, statusLine } from '@simbo/github-actions-report';

import type { SettingChange } from './apply-repository-settings.types.js';

/**
 * Formats a number of changes.
 *
 * @param count - The number.
 * @returns For example `1 change` or `3 changes`.
 */
export function changesCount(count: number): string {
  return `${count} change${count === 1 ? '' : 's'}`;
}

/**
 * Writes the changes to the job summary.
 *
 * @param changes - The applied changes, or the changes a dry run would apply.
 * @param params - The summary parameters.
 * @param params.repository - The repository, as `owner/repo`.
 * @param params.dryRun - Whether nothing was written.
 */
export async function writeSummary(
  changes: SettingChange[],
  params: { repository: string; dryRun: boolean },
): Promise<void> {
  const repository = code(params.repository);
  let status: string;
  if (changes.length === 0) {
    status = statusLine('success', `${repository} already matches the configuration.`);
  } else if (params.dryRun) {
    status = statusLine({ icon: '🧪' }, `Dry run: ${changesCount(changes.length)} to ${repository} would be applied.`);
  } else {
    status = statusLine('success', `Applied ${changesCount(changes.length)} to ${repository}.`);
  }
  summary.addHeading('⚙️ Repository Settings', 2).addRaw(status, true);
  if (changes.length > 0) {
    summary.addTable([
      headerRow('Setting', 'Change'),
      ...changes.map(({ setting, change }) => [code(setting), escapeHtml(change)]),
    ]);
  }
  await summary.write();
}

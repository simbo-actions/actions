import { relative } from 'node:path';
import { cwd } from 'node:process';

import { summary } from '@actions/core';
import { code, escapeHtml, headerRow, statusLine } from '@simbo/github-actions-report';
import { displayPath } from '@simbo/monorepo-utils';

import type { SelectedPackage } from './workspace-package.types.js';

/**
 * The heading of the job summary.
 */
const HEADING = '📦 Workspace Package';

/**
 * Writes the selected package to the job summary: a status line and a table of
 * its facts.
 *
 * @param pkg - The selected package with its changelog.
 * @param expectVersion - The expected version, if checked.
 */
export async function writeSummary(pkg: SelectedPackage, expectVersion: string | undefined): Promise<void> {
  const path = displayPath(pkg.relativePath);
  const version = pkg.version === undefined ? 'no version' : escapeHtml(pkg.version);
  const checked = expectVersion === undefined ? '' : ' (as expected)';
  const changelog = displayPath(relative(cwd(), pkg.changelog));
  await summary
    .addHeading(HEADING, 2)
    .addRaw(statusLine('success', `${code(pkg.name)} ${version} in ${code(path)}.`), true)
    .addTable([
      headerRow('Field', 'Value'),
      ['Name', code(pkg.name)],
      ['Path', code(path)],
      ['Version', `${version}${checked}`],
      ['Private', String(pkg.private)],
      ['Changelog', pkg.hasChangelog ? code(changelog) : 'none'],
    ])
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
    .addRaw(statusLine('failure', escapeHtml(message)), true)
    .write();
}

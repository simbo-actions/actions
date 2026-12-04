import { relative, resolve } from 'node:path';

import { error, summary, warning } from '@actions/core';
import type { ChangesetStatus } from '@simbo/changesets-utils';
import { plural } from '@simbo/plural';
import escapeHtml from 'escape-html';
import isPathInside from 'is-path-inside';

/**
 * Returns the path of a file relative to the workspace, for an annotation.
 *
 * @param workspace - The absolute directory of the checkout.
 * @param rootDir - The absolute root the file is relative to.
 * @param file - The file, relative to the root.
 * @returns The path, or `undefined` if the file is outside of the workspace.
 */
export function annotationPath(workspace: string, rootDir: string, file: string): string | undefined {
  const path = resolve(rootDir, file);
  return isPathInside(path, workspace) ? relative(workspace, path) : undefined;
}

/**
 * Annotates every problem, on its file if it has one inside the workspace.
 *
 * @param status - The changeset status.
 * @param params - The workspace the annotation paths are relative to, and whether problems fail the action.
 * @param params.workspace - The absolute directory of the checkout, with symbolic links resolved.
 * @param params.failing - Whether problems fail the action.
 */
export function annotateProblems(status: ChangesetStatus, params: { workspace: string; failing: boolean }): void {
  const annotate = params.failing ? error : warning;
  for (const { file, message } of status.problems) {
    const path = file && annotationPath(params.workspace, status.rootDir, file);
    annotate(message, { title: 'Changeset Problem', ...(path && { file: path }) });
  }
}

/**
 * Writes the changesets, their releases, and their problems to the job summary.
 *
 * @param status - The changeset status.
 * @param params - The ref the changesets are compared with, and whether problems fail the action.
 * @param params.since - The ref, or `undefined` for all changesets.
 * @param params.failing - Whether problems fail the action.
 */
export async function writeSummary(
  status: ChangesetStatus,
  params: { since: string | undefined; failing: boolean },
): Promise<void> {
  const scope = params.since ? ` added or changed since <code>${escapeHtml(params.since)}</code>` : '';
  summary.addHeading('🦋 Changesets Status', 2);

  if (status.files.length === 0) {
    summary.addRaw(`ℹ️ No changesets${scope}.`, true);
  } else {
    const releasing = status.releasing
      ? `releasing ${plural(status.releases.length, 'package')}`
      : 'releasing no package';
    summary.addRaw(
      `${status.releasing ? '✅' : 'ℹ️'} ${plural(status.files.length, 'changeset')}${scope}, ${releasing}.`,
      true,
    );
  }

  if (status.releases.length > 0) {
    summary.addTable([
      [
        { data: 'Package', header: true },
        { data: 'Type', header: true },
        { data: 'Version', header: true },
      ],
      ...status.releases.map(({ name, type, oldVersion, newVersion }) => [
        `<code>${escapeHtml(name)}</code>`,
        type,
        `${escapeHtml(oldVersion)} → ${escapeHtml(newVersion)}`,
      ]),
    ]);
  }

  if (status.problems.length > 0) {
    summary
      .addRaw(
        `${params.failing ? '❌' : '⚠️'} <strong>${plural(status.problems.length, 'problem')} found.</strong>`,
        true,
      )
      .addTable([
        [
          { data: 'File', header: true },
          { data: 'Problem', header: true },
        ],
        ...status.problems.map(({ file, message }) => [
          file ? `<code>${escapeHtml(file)}</code>` : '–',
          escapeHtml(message),
        ]),
      ]);
  }

  if (status.files.length > 0) {
    summary.addRaw(`<sub>Changesets: ${status.files.map(file => escapeHtml(file)).join(', ')}</sub>`, true);
  }
  await summary.write();
}

import { cwd, env } from 'node:process';

import { info, setOutput } from '@actions/core';
import { getChangesetStatus } from '@simbo/changesets-utils';
import { plural } from '@simbo/plural';

import { parseActionInputs } from './action-inputs.js';
import { findChangesetsRoot } from './changesets-root.js';
import { annotateProblems, writeSummary } from './report.js';

/**
 * Main entry point for the changesets-status action.
 *
 * Reads and checks the changesets with the rules of Changesets, sets the
 * outputs, annotates every problem, and writes the job summary.
 *
 * @throws {Error} if a changeset, the configuration, or the pre mode state has a problem (unless "fail-on-problems" is false), or the repository cannot be read.
 */
export async function main(): Promise<void> {
  const { workingDirectory, since, failOnProblems } = parseActionInputs();
  const status = await getChangesetStatus({ cwd: workingDirectory, since });

  setOutput('present', String(status.files.length > 0));
  setOutput('valid', String(status.problems.length === 0));
  setOutput('releasing', String(status.releasing));
  setOutput('files', JSON.stringify(status.files));
  setOutput('problems', JSON.stringify(status.problems));
  setOutput(
    'releases',
    JSON.stringify(
      status.releases.map(({ name, type, oldVersion, newVersion }) => ({ name, type, oldVersion, newVersion })),
    ),
  );
  setOutput('pending', JSON.stringify(status.pending));

  info(
    `${plural(status.files.length, 'changeset')}${since ? ` since "${since}"` : ''}, ` +
      `${plural(status.releases.length, 'package')} to release, ${plural(status.problems.length, 'problem')}.`,
  );
  annotateProblems(status, {
    root: await findChangesetsRoot(workingDirectory),
    workspace: env.GITHUB_WORKSPACE ?? cwd(),
    failing: failOnProblems,
  });
  await writeSummary(status, { since, failing: failOnProblems });

  if (failOnProblems && status.problems.length > 0) {
    throw new Error(
      `Found ${plural(status.problems.length, 'problem')} with the changesets; Changesets cannot version them. See the annotations.`,
    );
  }
}

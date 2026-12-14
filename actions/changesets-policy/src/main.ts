import { realpath } from 'node:fs/promises';
import { cwd, env } from 'node:process';

import { info, setOutput } from '@actions/core';
import { plural } from '@simbo/plural';

import { parseActionInputs } from './action-inputs.js';
import { checkPolicy } from './check-policy.js';
import { readPullRequestContext } from './pull-request-context.js';
import { annotateViolations, describeResult, writeSummary } from './report.js';

/**
 * Main entry point for the changesets-policy action.
 *
 * Checks the changesets against the policy of the inputs, sets the outputs,
 * annotates every violation, and writes the job summary.
 *
 * @throws {Error} if the policy is violated (unless "fail-on-violations" is false), or the repository cannot be read.
 */
export async function main(): Promise<void> {
  const inputs = parseActionInputs();
  const result = await checkPolicy(inputs, await readPullRequestContext(env));
  const { requirement, status, violations } = result;

  setOutput('passed', String(violations.length === 0));
  setOutput('violations', JSON.stringify(violations));
  setOutput('valid', String(status.problems.length === 0));
  setOutput('required', String(requirement.required));
  setOutput('satisfied', String(requirement.satisfied));
  setOutput('reason', requirement.reason);
  setOutput('packages', JSON.stringify(requirement.packages.map(({ name }) => name)));
  setOutput('added-files', JSON.stringify(status.added));
  setOutput('changed-files', JSON.stringify(status.changed));
  setOutput('consumed-checked', String(result.consumedChecked));
  setOutput('consumed-files', JSON.stringify(result.consumedFiles));
  setOutput(
    'releases',
    JSON.stringify(
      status.releases.map(({ name, type, oldVersion, newVersion }) => ({ name, type, oldVersion, newVersion })),
    ),
  );
  setOutput('unreleased-base-files', JSON.stringify(result.unreleasedBaseFiles));
  setOutput('dropped-base-files', JSON.stringify(result.droppedBaseFiles));
  setOutput('pending', JSON.stringify(status.pending));

  info(describeResult(result));
  annotateViolations(result, {
    workspace: await realpath(env.GITHUB_WORKSPACE ?? cwd()),
    failing: inputs.failOnViolations,
  });
  await writeSummary(result, inputs.failOnViolations);

  if (inputs.failOnViolations && violations.length > 0) {
    throw new Error(`Found ${plural(violations.length, 'violation')} of the changesets policy. See the annotations.`);
  }
}

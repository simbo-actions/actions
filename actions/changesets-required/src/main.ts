import { env } from 'node:process';

import { info, setOutput, warning } from '@actions/core';

import { parseActionInputs } from './action-inputs.js';
import { checkRequirement } from './check-requirement.js';
import { readPullRequestContext } from './pull-request-context.js';
import { describeRequirement, unsatisfiedMessage, writeSummary } from './report.js';

/**
 * Main entry point for the changesets-required action.
 *
 * Decides whether the changes since the base need a changeset, with the rules
 * of Changesets and the exemptions of the inputs, and whether one is added.
 *
 * @throws {Error} if a changeset is required and missing (unless "fail-on-unsatisfied" is false), or the repository cannot be read.
 */
export async function main(): Promise<void> {
  const inputs = parseActionInputs();
  const requirement = await checkRequirement(inputs, await readPullRequestContext(env));

  setOutput('required', String(requirement.required));
  setOutput('satisfied', String(requirement.satisfied));
  setOutput('reason', requirement.reason);
  setOutput('packages', JSON.stringify(requirement.packages.map(({ name }) => name)));
  const triggeringFiles = Object.fromEntries(requirement.packages.map(({ name, files }) => [name, files]));
  setOutput('triggering-files', JSON.stringify(triggeringFiles));
  setOutput('added-files', JSON.stringify(requirement.addedFiles));

  info(describeRequirement(requirement));
  await writeSummary(requirement, inputs.failOnUnsatisfied);

  if (requirement.satisfied) {
    return;
  }
  const message = unsatisfiedMessage(requirement);
  if (inputs.failOnUnsatisfied) {
    throw new Error(message);
  }
  warning(message, { title: 'Missing Changeset' });
}

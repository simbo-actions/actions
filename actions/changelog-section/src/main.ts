import { env } from 'node:process';

import { info, setOutput, warning } from '@actions/core';

import { parseActionInputs } from './action-inputs.js';
import { findSection } from './find-section.js';
import { readChangelog } from './read-changelog.js';
import { writeFailureSummary, writeSummary } from './summary.js';
import { writeBodyFile } from './write-body-file.js';

/**
 * Reports a failure in the job summary.
 *
 * A failure to write the summary is only a warning, so that the original
 * error stays the one the action fails with.
 *
 * @param error - The error the action fails with.
 */
async function reportFailure(error: unknown): Promise<void> {
  try {
    await writeFailureSummary(messageOf(error));
  } catch (summaryError) {
    warning(`Cannot write the job summary: ${messageOf(summaryError)}`);
  }
}

/**
 * Returns the message of an error, or the value as text.
 *
 * @param error - The error.
 * @returns The message.
 */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Main entry point for the changelog-section action.
 *
 * Reads the changelog, finds the section of the version, writes its body to
 * a file, and provides body, file, heading, and version as outputs.
 *
 * @throws {Error} if an input is invalid, the changelog cannot be read, it has no, an empty, or more than one section for the version, or the body file cannot be written.
 */
export async function main(): Promise<void> {
  let inputs;
  let section;
  let bodyFile;
  try {
    inputs = parseActionInputs();
    section = findSection(await readChangelog(inputs.file), inputs);
    bodyFile = await writeBodyFile(section.body, env.RUNNER_TEMP);
  } catch (error) {
    await reportFailure(error);
    throw error;
  }

  setOutput('body', section.body);
  setOutput('body-file', bodyFile);
  setOutput('heading', section.heading);
  setOutput('version', section.version);

  info(`Found the section of ${section.version} in ${inputs.file} (line ${section.line}), written to ${bodyFile}.`);
  await writeSummary(section, inputs.file);
}

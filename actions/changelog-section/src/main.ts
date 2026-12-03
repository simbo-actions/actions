import { env } from 'node:process';

import { info, setOutput } from '@actions/core';

import { parseActionInputs } from './action-inputs.js';
import { findSection } from './find-section.js';
import { readChangelog } from './read-changelog.js';
import { writeFailureSummary, writeSummary } from './summary.js';
import { writeBodyFile } from './write-body-file.js';

/**
 * Main entry point for the changelog-section action.
 *
 * Reads the changelog, finds the section of the version, writes its body to
 * a file, and provides body, file, heading, and version as outputs.
 *
 * @throws {Error} if an input is invalid, the changelog cannot be read, or it has no, an empty, or more than one section for the version.
 */
export async function main(): Promise<void> {
  const inputs = parseActionInputs();
  let section;
  try {
    section = findSection(await readChangelog(inputs.file), inputs);
  } catch (error) {
    await writeFailureSummary((error as Error).message);
    throw error;
  }
  const bodyFile = await writeBodyFile(section.body, env.RUNNER_TEMP);

  setOutput('body', section.body);
  setOutput('body-file', bodyFile);
  setOutput('heading', section.heading);
  setOutput('version', section.version);

  info(`Found the section of ${section.version} in ${inputs.file} (line ${section.line}), written to ${bodyFile}.`);
  await writeSummary(section, inputs.file);
}

import { env } from 'node:process';

import { info, setOutput } from '@actions/core';
import { parseTag } from '@simbo/release-tag';

import { parseActionInputs } from './action-inputs.js';
import { toInputError } from './input-error.js';
import { toOutputs } from './outputs.js';
import { writeSummary } from './summary.js';

/**
 * Main entry point for the parse-release-tag action.
 *
 * Parses the tag by the template, sets the outputs, and writes the summary.
 *
 * @throws {Error} if an input is invalid, or the tag does not match the template.
 */
export async function main(): Promise<void> {
  const { tag, tagFormat, allowPrerelease } = parseActionInputs();
  let outputs;
  try {
    outputs = toOutputs(parseTag(tagFormat, tag, { allowPrerelease }));
  } catch (error) {
    throw toInputError(error, tag, { type: env.GITHUB_REF_TYPE ?? '', name: env.GITHUB_REF_NAME ?? '' });
  }

  for (const [name, value] of Object.entries(outputs)) {
    setOutput(name, value);
  }
  info(`Parsed "${outputs.tag}" by "${tagFormat}": version ${outputs.version}.`);
  await writeSummary(outputs);
}

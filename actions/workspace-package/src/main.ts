import { info, setOutput, warning } from '@actions/core';
import { stringifyError } from '@simbo/stringify-error';

import { parseActionInputs } from './action-inputs.js';
import { checkVersion } from './check-version.js';
import { findCandidates } from './find-candidates.js';
import { toOutputs, withChangelog } from './outputs.js';
import { lockfileHint, selectPackage } from './select-package.js';
import { writeFailureSummary, writeSummary } from './summary.js';
import type { ActionOutputs, ParsedActionInputs, SelectedPackage } from './workspace-package.types.js';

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
    await writeFailureSummary(stringifyError(error));
  } catch (summaryError) {
    warning(`Cannot write the job summary: ${stringifyError(summaryError)}`);
  }
}

/**
 * Finds the package, checks its version, and builds the outputs.
 *
 * @param inputs - The parsed inputs.
 * @returns The selected package and the outputs.
 * @throws {Error} if no package or more than one matches, a manifest cannot be read, or the version differs.
 */
async function findPackage(inputs: ParsedActionInputs): Promise<{ pkg: SelectedPackage; outputs: ActionOutputs }> {
  const candidates = await findCandidates(inputs.workingDirectory, inputs.includeRoot);
  const candidate = await selectPackage(candidates, inputs.selectors, inputs.includeRoot);
  const hint = await lockfileHint(candidates);
  if (hint !== undefined) {
    // The selection is valid, but probably not the package that was meant.
    warning(hint);
  }
  checkVersion(candidate, inputs.expectVersion);
  const pkg = await withChangelog(candidate);
  return { pkg, outputs: toOutputs(pkg, candidates) };
}

/**
 * Main entry point for the workspace-package action.
 *
 * Finds exactly one package of the repository, checks its version if asked,
 * sets the outputs, and writes the summary, also on a failure.
 *
 * @throws {Error} if an input is invalid, no package or more than one matches, a manifest cannot be read, or the version differs.
 */
export async function main(): Promise<void> {
  let inputs;
  let result;
  try {
    inputs = parseActionInputs();
    result = await findPackage(inputs);
  } catch (error) {
    await reportFailure(error);
    throw error;
  }

  for (const [name, value] of Object.entries(result.outputs)) {
    setOutput(name, value);
  }
  const { pkg, outputs } = result;
  info(`Found ${pkg.name} ${outputs.version || '(no version)'} in ${outputs.path}.`);
  await writeSummary(pkg, inputs.expectVersion);
}

import { info, setOutput } from '@actions/core';
import { verifyArchive } from '@simbo/package-archive';

import { parseActionInputs } from './action-inputs.js';
import { resolveArchiveDirectory } from './archive-directory.js';
import { toActionError } from './archive-error.js';
import { writeSummary } from './summary.js';
import type { ActionOutputs } from './verify-package-archive.types.js';

/**
 * Main entry point for the verify-package-archive action.
 *
 * Verifies the archive in the directory against its SHA256SUMS and the
 * expected package, sets the outputs, and writes the summary.
 *
 * @throws {Error} if an input is invalid, or the archive does not match.
 */
export async function main(): Promise<void> {
  const inputs = parseActionInputs();
  const directory = await resolveArchiveDirectory(inputs.directory);
  let verified;
  try {
    verified = await verifyArchive(directory, {
      name: inputs.name,
      version: inputs.version,
      archive: inputs.archive,
    });
  } catch (error) {
    throw toActionError(error, inputs, directory);
  }

  // verifyArchive() checked that name and version are the expected strings.
  const outputs: ActionOutputs = {
    archive: verified.archive,
    digest: verified.digest,
    private: String(verified.private),
    name: String(verified.manifest.name),
    version: String(verified.manifest.version),
  };
  for (const [name, value] of Object.entries(outputs)) {
    setOutput(name, value);
  }
  info(`Verified ${outputs.name} ${outputs.version} in ${outputs.archive}: sha256 ${outputs.digest}`);
  await writeSummary(outputs);
}

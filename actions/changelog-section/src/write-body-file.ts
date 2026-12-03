import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { BODY_DIRECTORY_PREFIX, BODY_FILE_NAME } from './changelog-section-constants.js';

/**
 * Writes the body of a section to a file in a new temporary directory, so that
 * two steps in one job never write the same file.
 *
 * @param body - The body, with LF line endings.
 * @param temporaryDirectory - The directory to create the new directory in, usually `RUNNER_TEMP`; defaults to the temporary directory of the system.
 * @returns The absolute path of the file.
 */
export async function writeBodyFile(body: string, temporaryDirectory?: string): Promise<string> {
  const parent = temporaryDirectory === undefined || temporaryDirectory === '' ? tmpdir() : temporaryDirectory;
  const directory = await mkdtemp(join(parent, BODY_DIRECTORY_PREFIX));
  const path = join(directory, BODY_FILE_NAME);
  await writeFile(path, `${body}\n`, 'utf8');
  return path;
}

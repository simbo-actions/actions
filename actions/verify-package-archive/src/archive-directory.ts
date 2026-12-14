import { realpath } from 'node:fs/promises';
import { resolve } from 'node:path';

import { getPathType, isDirectory } from '@simbo/accessible';
import { findRunnerDirectories, resolveInRunnerDirectory } from '@simbo/github-actions-utils';

/**
 * Resolves the directory with the archive.
 *
 * The directory must exist and be inside the workspace or the temporary
 * directory of the runner, or be one of them, with symbolic links resolved.
 *
 * @param input - The input `directory`.
 * @returns The absolute path, with symbolic links resolved.
 * @throws {Error} if the directory is missing, not a directory, or outside of
 * the workspace and the temporary directory of the runner.
 */
export async function resolveArchiveDirectory(input: string): Promise<string> {
  const path = resolve(input);
  const invalid = (problem: string): Error => new Error(`Invalid input "directory": "${input}" ${problem}.`);
  if (!(await getPathType(path))) {
    throw invalid('does not exist');
  }
  // A link to a directory is followed: it is resolved and checked below.
  if (!(await isDirectory(path))) {
    throw invalid('is not a directory');
  }
  const inside = await resolveInRunnerDirectory(path);
  if (inside) {
    return inside;
  }
  const real = await realpath(path);
  if ((await findRunnerDirectories()).includes(real)) {
    return real;
  }
  throw invalid('is outside of the workspace and the temporary directory of the runner');
}

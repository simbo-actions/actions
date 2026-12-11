import { realpath } from 'node:fs/promises';
import { cwd, env } from 'node:process';

import isPathInside from 'is-path-inside';

/**
 * Resolves the directories that files may be published from: the workspace
 * and the temporary directory of the runner, with symbolic links resolved.
 * A directory that does not exist is left out, as it contains no file.
 *
 * @returns The existing directories.
 */
export async function findAllowedDirectories(): Promise<string[]> {
  const roots = [env.GITHUB_WORKSPACE ?? cwd(), ...(env.RUNNER_TEMP ? [env.RUNNER_TEMP] : [])];
  const resolved = await Promise.allSettled(roots.map(async root => realpath(root)));
  return resolved.filter(result => result.status === 'fulfilled').map(({ value }) => value);
}

/**
 * Checks whether a file is inside one of the allowed directories, with
 * symbolic links resolved, so that no other file of the runner is published.
 *
 * @param path - The absolute path of an existing file.
 * @param directories - The allowed directories, from `findAllowedDirectories()`.
 * @returns `true` if the file is inside one of the directories.
 */
export async function isInAllowedDirectory(path: string, directories: readonly string[]): Promise<boolean> {
  const file = await realpath(path);
  return directories.some(directory => isPathInside(file, directory));
}

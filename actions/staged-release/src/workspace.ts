import { realpath } from 'node:fs/promises';
import { cwd, env } from 'node:process';

import isPathInside from 'is-path-inside';

/**
 * Checks whether a file is inside the workspace or the temporary directory of
 * the runner, with symbolic links resolved, so that no other file of the
 * runner is published.
 *
 * @param path - The absolute path of an existing file.
 * @returns `true` if the file is inside the workspace or the temporary directory.
 */
export async function isInWorkspace(path: string): Promise<boolean> {
  const file = await realpath(path);
  const roots = [env.GITHUB_WORKSPACE ?? cwd(), ...(env.RUNNER_TEMP ? [env.RUNNER_TEMP] : [])];
  for (const root of roots) {
    if (isPathInside(file, await realpath(root))) {
      return true;
    }
  }
  return false;
}

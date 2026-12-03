import { stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

/**
 * Checks whether a path is a directory.
 *
 * @param path - The path.
 * @returns Whether the path exists and is a directory.
 */
async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Finds the root with `.changeset/` from a directory inside the repository, so
 * that paths relative to the root can be annotated.
 *
 * @param directory - A directory inside the repository.
 * @returns The absolute root, or the directory itself if no parent has `.changeset/`.
 */
export async function findChangesetsRoot(directory: string): Promise<string> {
  const start = resolve(directory);
  for (let current = start; ; current = dirname(current)) {
    if (await isDirectory(join(current, '.changeset'))) {
      return current;
    }
    if (dirname(current) === current) {
      return start;
    }
  }
}

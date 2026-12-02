import { git, gitSucceeds } from '@simbo/git-exec';

/**
 * Returns the root of the Git working tree that contains the directory.
 *
 * @param cwd - The directory.
 * @returns The absolute path of the working tree root, or `undefined` outside of a Git repository.
 */
export async function getRepositoryRoot(cwd: string): Promise<string | undefined> {
  try {
    return await git(['rev-parse', '--show-toplevel'], { cwd });
  } catch {
    return undefined;
  }
}

/**
 * Returns the object ID of `HEAD`.
 *
 * @param cwd - The directory of the Git repository.
 * @returns The object ID, or `undefined` if the repository has no commits.
 */
export async function getHeadOid(cwd: string): Promise<string | undefined> {
  try {
    return await git(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], { cwd });
  } catch {
    return undefined;
  }
}

/**
 * Returns the index entry (mode) of a path.
 *
 * @param cwd - The directory of the Git repository.
 * @param path - The path relative to the repository root.
 * @returns The file mode, or `undefined` if the path is not in the index.
 */
export async function getIndexMode(cwd: string, path: string): Promise<string | undefined> {
  const output = await git(['ls-files', '--stage', '--', `:(literal)${path}`], { cwd });
  return output ? output.split(' ', 1)[0] : undefined;
}

/**
 * Checks whether a path exists in the tree of `HEAD`.
 *
 * @param cwd - The directory of the Git repository.
 * @param path - The path relative to the repository root.
 * @returns `true` if the path exists in `HEAD`.
 */
export async function existsInHead(cwd: string, path: string): Promise<boolean> {
  return gitSucceeds(['cat-file', '-e', `HEAD:${path}`], { cwd });
}

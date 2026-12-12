import { GitRepositoryError, resolveCommit } from '@simbo/git-repository';

/**
 * Resolves the base to a commit.
 *
 * @param base - The Git revision, as given.
 * @param cwd - A directory inside the repository.
 * @returns The SHA of the commit.
 * @throws {Error} if the base is not a commit in the repository, with a hint to fetch more history in a shallow clone.
 */
export async function resolveBase(base: string, cwd: string): Promise<string> {
  try {
    return await resolveCommit(base, { cwd });
  } catch (error) {
    if (!(error instanceof GitRepositoryError)) throw error;
    if (error.reason === 'unknown-ref') {
      throw new Error(`The base "${base}" is not a commit in this repository.`, { cause: error });
    }
    if (error.reason === 'missing-history') {
      throw new Error(
        `The base "${base}" is not a commit in the fetched history. The checkout is shallow; fetch the history, for example with "fetch-depth: 0", or "fetch-depth: 2" for "HEAD~1".`,
        { cause: error },
      );
    }
    throw error;
  }
}

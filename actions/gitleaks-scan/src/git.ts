import { debug } from '@actions/core';
import { GitError, git as runGit } from '@simbo/git-exec';

/**
 * Runs a Git command; the commands appear in the debug log.
 *
 * @param cwd - The repository.
 * @param args - The Git arguments.
 * @returns The exit code and the trimmed standard output, which is empty if Git failed.
 * @throws {GitError} if Git could not run to completion.
 */
async function git(cwd: string, args: string[]): Promise<{ exitCode: number; stdout: string }> {
  try {
    return { exitCode: 0, stdout: await runGit(args, { cwd, debug }) };
  } catch (error) {
    if (error instanceof GitError && error.exitCode !== undefined) {
      return { exitCode: error.exitCode, stdout: '' };
    }
    throw error;
  }
}

/**
 * Checks whether a Git repository is a shallow clone.
 *
 * @param cwd - The repository.
 * @returns `true` if the repository is shallow.
 * @throws {Error} if the directory is not a Git repository.
 */
export async function isShallowRepository(cwd: string): Promise<boolean> {
  const { exitCode, stdout } = await git(cwd, ['rev-parse', '--is-shallow-repository']);
  if (exitCode !== 0) {
    throw new Error(`"${cwd}" is not a Git repository. Check it out first, or use the scope "files".`);
  }
  return stdout === 'true';
}

/**
 * Checks whether a commit exists in the repository.
 *
 * @param cwd - The repository.
 * @param sha - The commit SHA.
 * @returns `true` if the commit exists.
 */
export async function hasCommit(cwd: string, sha: string): Promise<boolean> {
  const { exitCode, stdout } = await git(cwd, ['cat-file', '-t', sha]);
  return exitCode === 0 && stdout === 'commit';
}

/**
 * Counts the commits that `git log` selects with the given options.
 *
 * @param cwd - The repository.
 * @param revisions - Revisions and options for `git rev-list`.
 * @returns The number of commits.
 * @throws {Error} if Git cannot resolve the revisions.
 */
export async function countCommits(cwd: string, revisions: string[]): Promise<number> {
  const { exitCode, stdout } = await git(cwd, ['rev-list', '--count', ...revisions]);
  if (exitCode !== 0) {
    throw new Error(`Git cannot list the commits of "${revisions.join(' ')}".`);
  }
  return Number(stdout);
}

/**
 * Lists the remote-tracking branches, without `refs/remotes/`.
 *
 * @param cwd - The repository.
 * @returns The branch names, for example `origin/main`.
 */
export async function listRemoteBranches(cwd: string): Promise<string[]> {
  const { stdout } = await git(cwd, ['for-each-ref', '--format=%(refname:lstrip=2)', 'refs/remotes']);
  return stdout.split('\n').filter(Boolean);
}

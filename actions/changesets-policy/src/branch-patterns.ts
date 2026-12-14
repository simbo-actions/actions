import { GIT_REFS_HEADS_PREFIX, GIT_REFS_REMOTES_PREFIX } from '@simbo/git-refs';
import { listRemoteBranches } from '@simbo/git-repository';

/**
 * Turns a branch pattern into a regular expression: `**` matches any
 * characters, `*` any characters except `/`, everything else itself.
 *
 * @param pattern - The branch pattern.
 * @returns The regular expression for the whole branch name.
 */
function patternToRegExp(pattern: string): RegExp {
  const source = pattern
    .split('**')
    .map(part =>
      part
        .split('*')
        .map(text => text.replace(/[$()+.?[\\\]^{|}]/g, '\\$&'))
        .join('[^/]*'),
    )
    .join('.*');
  return new RegExp(`^${source}$`);
}

/**
 * Checks whether a branch matches at least one of the patterns.
 *
 * @param branch - The branch name, without `refs/heads/`.
 * @param patterns - The branch patterns.
 * @returns Whether a pattern matches.
 */
export function matchesBranch(branch: string, patterns: readonly string[]): boolean {
  return patterns.some(pattern => patternToRegExp(pattern).test(branch));
}

/**
 * Finds the branch name of a ref that names a branch: a local branch as
 * `refs/heads/<branch>`, or a remote-tracking branch of any remote, as
 * `<remote>/<branch>` or `refs/remotes/<remote>/<branch>`.
 *
 * @param cwd - A directory inside the repository.
 * @param ref - The ref, such as the input "base".
 * @returns The branch name, or an empty string if the ref names no branch, such as a commit SHA.
 * @throws {Error} if the remote-tracking branches cannot be read.
 */
export async function findBranchOfRef(cwd: string, ref: string): Promise<string> {
  if (ref.startsWith(GIT_REFS_HEADS_PREFIX)) {
    return ref.slice(GIT_REFS_HEADS_PREFIX.length);
  }
  const full = ref.startsWith(GIT_REFS_REMOTES_PREFIX) ? ref : `${GIT_REFS_REMOTES_PREFIX}${ref}`;
  const branches = await listRemoteBranches({ cwd });
  return branches.find(branch => branch.ref === full)?.name ?? '';
}

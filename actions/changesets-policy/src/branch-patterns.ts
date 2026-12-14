import { GIT_REFS_HEADS_PREFIX, GIT_REFS_REMOTES_PREFIX } from '@simbo/git-refs';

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
 * Reads the branch name from a ref that names a branch: `refs/heads/<branch>`,
 * `refs/remotes/<remote>/<branch>`, or `origin/<branch>`.
 *
 * @param ref - The ref, such as the input "base".
 * @returns The branch name, or an empty string if the ref names no branch, such as a commit SHA.
 */
export function branchOfRef(ref: string): string {
  if (ref.startsWith(GIT_REFS_HEADS_PREFIX)) {
    return ref.slice(GIT_REFS_HEADS_PREFIX.length);
  }
  const remote = ref.startsWith(GIT_REFS_REMOTES_PREFIX) ? ref.slice(GIT_REFS_REMOTES_PREFIX.length) : '';
  if (remote.includes('/')) {
    return remote.slice(remote.indexOf('/') + 1);
  }
  return ref.startsWith('origin/') ? ref.slice('origin/'.length) : '';
}

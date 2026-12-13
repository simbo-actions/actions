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

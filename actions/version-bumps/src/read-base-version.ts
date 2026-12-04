import { git, gitSucceeds } from '@simbo/git-exec';
import { parseVersion } from '@simbo/release-tag';

import type { BaseVersion, FoundPackage } from './version-bumps.types.js';

/**
 * A byte order mark, which editors may write at the start of a file and npm accepts.
 */
const BYTE_ORDER_MARK = '\u{FEFF}';

/**
 * Reads the version of a package at a commit.
 *
 * The manifest is read relative to the package folder, so that a monorepo in
 * a subfolder of the Git repository works as well.
 *
 * @param pkg - The package.
 * @param sha - The commit to read from.
 * @returns Whether the manifest exists at the commit, and its version if it is valid.
 * @throws {Error} if the manifest at the commit is not valid JSON.
 */
export async function readBaseVersion(pkg: FoundPackage, sha: string): Promise<BaseVersion> {
  const object = `${sha}:./package.json`;
  if (!(await gitSucceeds(['cat-file', '-e', object], { cwd: pkg.absolutePath }))) {
    return { exists: false, version: undefined };
  }

  const content = await git(['show', object], { cwd: pkg.absolutePath });
  let manifest: unknown;
  try {
    manifest = JSON.parse(content.startsWith(BYTE_ORDER_MARK) ? content.slice(BYTE_ORDER_MARK.length) : content);
  } catch (error) {
    // JSON.parse() throws only SyntaxError.
    throw new Error(`${pkg.path}/package.json at ${sha} is not valid JSON: ${(error as SyntaxError).message}`, {
      cause: error,
    });
  }

  const version = (manifest as { version?: unknown } | null)?.version;
  if (typeof version === 'string') {
    try {
      return { exists: true, version: parseVersion(version).version };
    } catch {
      // An invalid version is treated like a missing one.
    }
  }
  return { exists: true, version: undefined };
}

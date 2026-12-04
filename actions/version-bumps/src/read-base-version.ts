import { warning } from '@actions/core';
import { git, gitSucceeds } from '@simbo/git-exec';
import { parseVersion } from '@simbo/release-tag';

import type { FoundPackage } from './version-bumps.types.js';

/**
 * Reads the version of a package at a commit.
 *
 * The manifest is read relative to the package folder, so that a monorepo in
 * a subfolder of the Git repository works as well.
 *
 * @param pkg - The package.
 * @param sha - The commit to read from.
 * @returns The version at the commit, or `undefined` if the package has no manifest or no valid version there.
 * @throws {Error} if the manifest at the commit is not valid JSON.
 */
export async function readBaseVersion(pkg: FoundPackage, sha: string): Promise<string | undefined> {
  const object = `${sha}:./package.json`;
  if (!(await gitSucceeds(['cat-file', '-e', object], { cwd: pkg.absolutePath }))) {
    return undefined;
  }

  const content = await git(['show', object], { cwd: pkg.absolutePath });
  let manifest: unknown;
  try {
    manifest = JSON.parse(content);
  } catch (error) {
    // JSON.parse() throws only SyntaxError.
    throw new Error(`${pkg.path}/package.json at ${sha} is not valid JSON: ${(error as SyntaxError).message}`, {
      cause: error,
    });
  }

  const version = (manifest as { version?: unknown } | null)?.version;
  if (typeof version === 'string') {
    try {
      return parseVersion(version).version;
    } catch {
      // Reported below, like a missing version.
    }
  }
  warning(`${pkg.name} in ${pkg.path} has no valid version at ${sha}; it counts as new.`, {
    title: 'No Previous Version',
  });
  return undefined;
}

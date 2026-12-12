import { realpath } from 'node:fs/promises';
import { resolve } from 'node:path';

import { isDirectory } from '@simbo/accessible';
import { findGitRepositoryRoot } from '@simbo/git-repository';
import { displayPath, findPackageRoot, readPackages, type PackageInfo } from '@simbo/monorepo-utils';
import isPathInside from 'is-path-inside';

import type { FoundPackage, FoundPackages, Repository } from './version-bumps.types.js';

/**
 * Finds the Git repository that contains the working directory.
 *
 * @param workingDirectory - A directory inside the repository, as given.
 * @returns The working directory as given and as absolute path, and the root of the Git repository.
 * @throws {Error} if the directory does not exist or is not inside a Git repository.
 */
export async function findRepository(workingDirectory: string): Promise<Repository> {
  const workingDir = resolve(workingDirectory);
  if (!(await isDirectory(workingDir))) {
    throw new Error(
      `The working directory "${workingDirectory}" does not exist. Set "working-directory" to a directory inside the checked out repository.`,
    );
  }

  const gitRoot = await findGitRepositoryRoot(workingDir);
  if (gitRoot === undefined) {
    throw new Error(
      `"${workingDirectory}" is not inside a Git repository. Check out the repository first, for example with actions/checkout.`,
    );
  }
  return { workingDirectory, workingDir, gitRoot };
}

/**
 * Finds the packages of the repository that contains the working directory:
 * the workspaces of a monorepo, optionally with its root package, or else the
 * nearest package.
 *
 * @param repository - The repository, as found by `findRepository()`.
 * @param options - Whether the root package of a monorepo counts.
 * @param options.includeRoot - Whether the root package of a monorepo counts.
 * @returns The root and the packages, sorted by path.
 * @throws {Error} if no package contains the working directory, the package is outside the Git repository, or a package cannot be read.
 */
export async function findPackages(repository: Repository, options: { includeRoot: boolean }): Promise<FoundPackages> {
  const { workingDirectory, workingDir, gitRoot } = repository;
  const packageRoot = await findPackageRoot({ workingDir });
  if (packageRoot === undefined) {
    throw new Error(
      `No package.json found from "${workingDirectory}". Set "working-directory" to a directory inside the package or monorepo.`,
    );
  }

  // The Git root has symbolic links resolved, so the package root needs them resolved, too.
  // It is checked before any package is read, so that no package outside the repository is read.
  const root = await realpath(packageRoot.path);
  if (root !== gitRoot && !isPathInside(root, gitRoot)) {
    throw new Error(
      `The package at "${root}" is outside the Git repository at "${gitRoot}". Set "working-directory" to a directory inside the checked out package.`,
    );
  }

  const found = await readPackages({ workingDir: root, includeRoot: options.includeRoot });
  if (found === undefined) {
    // The root has a package.json, so this happens only if it was removed meanwhile.
    throw new Error(`No package.json found at "${root}".`);
  }
  // A monorepo may list its root as a workspace; it still counts only with "include-root".
  const packages = found.packages.filter(pkg => !found.monorepo || options.includeRoot || !pkg.isRoot);
  return { root, monorepo: found.monorepo, packages: packages.map(pkg => toPackage(pkg)) };
}

/**
 * Converts the metadata of a package into a found package.
 *
 * @param pkg - The metadata of the package.
 * @returns The found package.
 */
function toPackage(pkg: PackageInfo): FoundPackage {
  return {
    name: pkg.name,
    version: pkg.version,
    private: pkg.private,
    path: displayPath(pkg.relativePath),
    dir: pkg.isRoot ? undefined : pkg.folderName,
    absolutePath: pkg.absolutePath,
  };
}

import { realpath } from 'node:fs/promises';
import { resolve } from 'node:path';

import { isDirectory } from '@simbo/accessible';
import { findGitRepositoryRoot } from '@simbo/git-repository';
import { findPackageRoot, getWorkspaceMetadata, readWorkspaces, type WorkspaceMetadata } from '@simbo/monorepo-utils';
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
  const root = await realpath(packageRoot.path);
  if (root !== gitRoot && !isPathInside(root, gitRoot)) {
    throw new Error(
      `The package at "${root}" is outside the Git repository at "${gitRoot}". Set "working-directory" to a directory inside the checked out package.`,
    );
  }

  const workspaces = packageRoot.monorepo ? await readWorkspaces({ workingDir: root }) : [];
  const packages = workspaces.map(workspace => toPackage(workspace, false));
  if (!packageRoot.monorepo || options.includeRoot) {
    packages.unshift(toPackage(await getWorkspaceMetadata('.', { workingDir: root }), true));
  }
  return { root, monorepo: packageRoot.monorepo, packages };
}

/**
 * Converts the metadata of a workspace into a package.
 *
 * @param workspace - The metadata of the workspace.
 * @param isRoot - Whether it is the root package.
 * @returns The package.
 */
function toPackage(workspace: WorkspaceMetadata, isRoot: boolean): FoundPackage {
  return {
    name: workspace.name,
    version: workspace.version,
    private: workspace.private,
    path: isRoot ? '.' : workspace.relativePath,
    dir: isRoot ? undefined : workspace.folderName,
    absolutePath: workspace.absolutePath,
  };
}

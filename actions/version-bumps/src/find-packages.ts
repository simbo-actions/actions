import { realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

import { findGitRepositoryRoot } from '@simbo/git-repository';
import { findPackageRoot, getWorkspaceMetadata, readWorkspaces, type WorkspaceMetadata } from '@simbo/monorepo-utils';

import type { FoundPackage, FoundPackages } from './version-bumps.types.js';

/**
 * Finds the packages of the repository that contains the working directory:
 * the workspaces of a monorepo, optionally with its root package, or else the
 * nearest package.
 *
 * @param workingDirectory - A directory inside the repository.
 * @param options - Whether the root package of a monorepo counts.
 * @param options.includeRoot - Whether the root package of a monorepo counts.
 * @returns The root and the packages, sorted by path.
 * @throws {Error} if the directory does not exist or is not inside a Git repository, no package contains it, the package is outside the Git repository, or a package cannot be read.
 */
export async function findPackages(
  workingDirectory: string,
  options: { includeRoot: boolean },
): Promise<FoundPackages> {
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

  const packageRoot = await findPackageRoot({ workingDir });
  if (packageRoot === undefined) {
    throw new Error(
      `No package.json found from "${workingDirectory}". Set "working-directory" to a directory inside the package or monorepo.`,
    );
  }

  // The Git root has symbolic links resolved, so the package root needs them resolved, too.
  const root = await realpath(packageRoot.path);
  if (!isInside(gitRoot, root)) {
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
 * Checks whether a path is an existing directory.
 *
 * @param path - The path.
 * @returns Whether the path is a directory.
 */
async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Checks whether a path is the directory or inside it.
 *
 * @param directory - The absolute directory.
 * @param path - The absolute path.
 * @returns Whether the path is the directory or inside it.
 */
function isInside(directory: string, path: string): boolean {
  const relativePath = relative(directory, path);
  return relativePath !== '..' && !relativePath.startsWith(`..${sep}`) && !isAbsolute(relativePath);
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

import { realpath } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

import { isDirectory } from '@simbo/accessible';
import { findRunnerDirectories } from '@simbo/github-actions-utils';
import { displayPath, findPackagePaths, type PackagePath } from '@simbo/monorepo-utils';
import { readPackageJson } from '@simbo/package-json';
import { plural } from '@simbo/plural';
import isPathInside from 'is-path-inside';
import pMap, { pMapSkip } from 'p-map';

import { READ_CONCURRENCY } from './workspace-package-constants.js';
import type { Candidate, Candidates } from './workspace-package.types.js';

/**
 * Finds the candidates of the repository that contains the working directory:
 * the workspaces of a monorepo, optionally with its root package, or else the
 * nearest package, as `version-bumps` does.
 *
 * The working directory and the root must be inside the workspace or the
 * temporary directory of the runner, so that no `package.json` above the
 * checkout is read.
 *
 * @param workingDirectory - A directory inside the repository, as given.
 * @param includeRoot - Whether the root package of a monorepo is a candidate.
 * @returns The root and its candidates, sorted by path.
 * @throws {Error} if the directory does not exist or is outside the runner directories, no package contains it, or a manifest cannot be read.
 */
export async function findCandidates(workingDirectory: string, includeRoot: boolean): Promise<Candidates> {
  const workingDir = resolve(workingDirectory);
  if (!(await isDirectory(workingDir))) {
    throw new Error(
      `The working directory "${workingDirectory}" does not exist. Set "working-directory" to a directory inside the checked out repository.`,
    );
  }
  const runnerDirectories = await findRunnerDirectories();
  await assertInside(workingDir, runnerDirectories, `The working directory "${workingDirectory}"`);

  const found = await findPackagePaths({ workingDir, includeRoot });
  if (found === undefined) {
    throw new Error(
      `No package.json found from "${workingDirectory}". Check out the repository first, or set "working-directory" to a directory inside the package or monorepo.`,
    );
  }
  const root = await assertInside(found.path, runnerDirectories, `The package at "${found.path}"`);

  // A monorepo may list its root as a workspace; it still counts only with "include-root".
  const paths = found.packages.filter(pkg => !found.monorepo || includeRoot || !pkg.isRoot);
  const packages = await readCandidates(paths);
  const rootManifest = packages.find(pkg => pkg.isRoot)?.packageJson ?? (await readRootManifest(found.path));
  return { root, monorepo: found.monorepo, packages, rootManifest };
}

/**
 * Resolves symbolic links of a directory and asserts that it is one of the
 * runner directories or inside one.
 *
 * @param path - The absolute path.
 * @param directories - The runner directories, with symbolic links resolved.
 * @param subject - The subject of the message.
 * @returns The path with symbolic links resolved.
 * @throws {Error} if the path is outside the runner directories.
 */
async function assertInside(path: string, directories: string[], subject: string): Promise<string> {
  const resolved = await realpath(path);
  if (directories.every(directory => resolved !== directory && !isPathInside(resolved, directory))) {
    throw new Error(
      `${subject} is outside the workspace of the runner. Set "working-directory" to a directory inside the checked out repository.`,
    );
  }
  return resolved;
}

/**
 * Reads the manifests of the candidates concurrently.
 *
 * All manifests are read, and every one that fails is reported, in the order
 * of the packages.
 *
 * @param paths - The paths of the packages.
 * @returns The candidates, in the order of the paths.
 * @throws {Error} if a manifest cannot be read, has a blank name, or a version that is not a string.
 */
async function readCandidates(paths: PackagePath[]): Promise<Candidate[]> {
  const errors: { index: number; message: string }[] = [];
  const candidates = await pMap(
    paths,
    async (path, index) => {
      try {
        return await readCandidate(path);
      } catch (error) {
        errors.push({ index, message: `${displayPath(path.relativePath)} (${messageOf(error)})` });
        return pMapSkip;
      }
    },
    { concurrency: READ_CONCURRENCY },
  );
  if (errors.length > 0) {
    errors.sort((a, b) => a.index - b.index);
    throw new Error(
      `Failed to read ${plural(errors.length, 'package', undefined, '%s')}: ${errors.map(({ message }) => message).join(', ')}`,
    );
  }
  return candidates;
}

/**
 * Reads and checks the manifest of one package.
 *
 * @param path - The path of the package.
 * @returns The candidate.
 * @throws {Error} if the manifest cannot be read, has a blank name, or a version that is not a string.
 */
async function readCandidate(path: PackagePath): Promise<Candidate> {
  const { relativePath, absolutePath, isRoot } = path;
  const packageJson = await readPackageJson(absolutePath);
  const { name, version } = packageJson;
  if (typeof name !== 'string' || name.trim() === '') {
    throw new Error('"name" is missing');
  }
  if (version !== undefined && typeof version !== 'string') {
    throw new Error('"version" is not a string');
  }
  return {
    name,
    version,
    // As in `@simbo/monorepo-utils`, which `version-bumps` reads packages with.
    private: !!packageJson.private,
    relativePath,
    absolutePath,
    folderName: basename(absolutePath),
    isRoot,
    packageJson,
  };
}

/**
 * Reads the manifest of the root for hints.
 *
 * @param root - The absolute path of the root.
 * @returns The manifest, or `undefined` if it cannot be read.
 */
async function readRootManifest(root: string): Promise<Candidate['packageJson'] | undefined> {
  try {
    return await readPackageJson(root);
  } catch {
    return undefined;
  }
}

/**
 * Returns the message of an error, or the value as text.
 *
 * @param error - The error.
 * @returns The message.
 */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

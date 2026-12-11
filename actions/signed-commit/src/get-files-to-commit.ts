import { lstat, readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, join, posix } from 'node:path';

import { info, warning } from '@actions/core';
import { isFile, isSymbolicLink } from '@simbo/accessible';
import { getGitChanges, GitChangeStatus } from '@simbo/git-changes';
import { gitBuffer, gitSucceeds } from '@simbo/git-exec';
import { findGitRepositoryRoot } from '@simbo/git-repository';
import isPathInside from 'is-path-inside';
import pMap from 'p-map';

import { matchesFilePatterns } from './file-pattern.js';
import { existsInHead, getIndexMode } from './git.js';
import {
  EXECUTABLE_PERMISSION_BITS,
  GIT_MODE_EXECUTABLE,
  GIT_MODE_SUBMODULE,
  GIT_MODE_SYMLINK,
  PATH_CONCURRENCY,
} from './signed-commit-constants.js';
import type { DetectChangesOption, FileChanges, ParsedActionInputs } from './signed-commit.types.js';

/**
 * Inputs needed to collect the files to commit.
 */
type FilesToCommitInputs = Pick<
  ParsedActionInputs,
  'workingDirectory' | 'additionsList' | 'deletionsList' | 'detectChanges' | 'filePatterns'
>;

/**
 * Collected additions (path to base64 contents) and deletions.
 */
interface Collection {
  workingDirectory: string;
  additions: Map<string, string>;
  deletions: Set<string>;
}

/**
 * Normalizes a path given as input to a repository path.
 *
 * @param path - The path relative to the working directory.
 * @returns The normalized path with forward slashes.
 * @throws {Error} if the path is absolute, empty, or points outside of the working directory.
 */
export function normalizeRepositoryPath(path: string): string {
  const normalized = posix.normalize(path.replaceAll('\\', '/')).replace(/^(\.\/)+/, '');
  if (normalized === '..' || normalized.startsWith('/') || normalized.startsWith('../') || isAbsolute(path)) {
    throw new Error(`Invalid path "${path}": paths must be relative to the working directory.`);
  }
  if (normalized === '.' || normalized === '') {
    throw new Error(`Invalid path "${path}": the path must point to a file.`);
  }
  return normalized;
}

/**
 * Encodes file contents as RFC 4648 base64 with padding, as required by `FileAddition.contents`.
 *
 * @param buffer - The file contents.
 * @returns The base64-encoded contents.
 */
function toBase64(buffer: Buffer): string {
  return buffer.toString('base64');
}

/**
 * Checks whether a path exists, without following a symbolic link.
 *
 * `@simbo/accessible` checks only files, directories, and links, so any other
 * kind of path, such as a named pipe, is found with `lstat`: it must fail the
 * action instead of counting as a deleted file.
 *
 * @param path - The absolute path.
 * @returns `true` for anything at the path, also a broken symbolic link.
 */
async function exists(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads a file from the working directory and adds it to the additions.
 *
 * @param collection - The collection to add to.
 * @param path - The repository path.
 * @param explicit - Whether the path was given explicitly.
 * @throws {Error} if the path is missing, a symbolic link, or not a file.
 */
async function addWorkingTreeFile(collection: Collection, path: string, explicit: boolean): Promise<void> {
  const absPath = join(collection.workingDirectory, path);
  if (!(await exists(absPath))) {
    throw new Error(`File not found: ${path}`);
  }
  if (await isSymbolicLink(absPath)) {
    throw new Error(`Symbolic links are not supported: ${path}`);
  }
  if (!(await isFile(absPath))) {
    // A path that cannot be read fails with its error instead of "not a file".
    await stat(absPath);
    throw new Error(explicit ? `Not a file: ${path}` : `Directories and submodules are not supported: ${path}`);
  }
  // A symbolic link in a parent directory must not lead outside of the working directory.
  const root = await realpath(collection.workingDirectory);
  if (!isPathInside(await realpath(absPath), root)) {
    throw new Error(`Invalid path "${path}": it leads outside of the working directory.`);
  }
  if ((await stat(absPath)).mode & EXECUTABLE_PERMISSION_BITS) {
    warning(`The executable bit is not preserved: ${path}`);
  }
  collection.additions.set(path, toBase64(await readFile(absPath)));
}

/**
 * Adds the explicitly given additions and deletions.
 *
 * @param collection - The collection to add to.
 * @param additionsList - The paths to add.
 * @param deletionsList - The paths to delete.
 * @throws {Error} if a path is invalid or both added and deleted.
 */
async function addExplicitPaths(
  collection: Collection,
  additionsList: string[],
  deletionsList: string[],
): Promise<void> {
  const additionPaths = additionsList.map(path => normalizeRepositoryPath(path));
  const deletionPaths = deletionsList.map(path => normalizeRepositoryPath(path));

  await pMap(additionPaths, async path => addWorkingTreeFile(collection, path, true), {
    concurrency: PATH_CONCURRENCY,
  });
  for (const path of deletionPaths) {
    if (collection.additions.has(path)) {
      throw new Error(`A path must not be both added and deleted: ${path}`);
    }
    collection.deletions.add(path);
  }
}

/**
 * Ensures the working directory is the root of a Git repository.
 *
 * @param workingDirectory - The working directory.
 * @throws {Error} if the working directory is not the root of a Git repository.
 */
async function assertRepositoryRoot(workingDirectory: string): Promise<void> {
  const root = await findGitRepositoryRoot(workingDirectory);
  if (!root) {
    throw new Error(`Cannot detect changes: "${workingDirectory}" is not a Git repository.`);
  }
  if ((await realpath(root)) !== (await realpath(workingDirectory))) {
    throw new Error(`Cannot detect changes: "${workingDirectory}" must be the root of the Git repository.`);
  }
}

/**
 * Collects all paths affected by Git changes. Renames and copies contribute
 * both paths; the actual state of every path is resolved separately.
 *
 * @param workingDirectory - The root of the Git repository.
 * @param detectChanges - Which changes to detect.
 * @returns The affected paths, sorted.
 * @throws {Error} if a path has merge conflicts.
 */
async function getCandidatePaths(workingDirectory: string, detectChanges: DetectChangesOption): Promise<string[]> {
  const candidates = new Set<string>();
  const changes = await getGitChanges(workingDirectory);
  for (const change of changes.values()) {
    if (change.staged === GitChangeStatus.Unmerged || change.unstaged === GitChangeStatus.Unmerged) {
      throw new Error(`Cannot commit a path with merge conflicts: ${change.path}`);
    }
    if (detectChanges === 'staged' && !change.staged) {
      continue;
    }
    candidates.add(change.path);
    if (change.originPath) {
      candidates.add(change.originPath);
    }
  }
  return [...candidates].toSorted((a, b) => a.localeCompare(b));
}

/**
 * Resolves a changed path against the working tree.
 *
 * @param collection - The collection to add to.
 * @param path - The repository path.
 */
async function resolveWorkingTreePath(collection: Collection, path: string): Promise<void> {
  const root = collection.workingDirectory;
  const pathExists = await exists(join(root, path));
  const inHead = await existsInHead(root, path);

  if (!pathExists) {
    if (inHead) {
      collection.deletions.add(path);
    }
    return;
  }

  // unchanged, for example the source of a copy
  if (inHead && (await gitSucceeds(['diff', '--quiet', 'HEAD', '--', `:(literal)${path}`], { cwd: root }))) {
    return;
  }

  await addWorkingTreeFile(collection, path, false);
}

/**
 * Resolves a changed path against the index.
 *
 * @param collection - The collection to add to.
 * @param path - The repository path.
 * @throws {Error} if the path is a symbolic link or a submodule.
 */
async function resolveIndexPath(collection: Collection, path: string): Promise<void> {
  const root = collection.workingDirectory;
  const mode = await getIndexMode(root, path);
  const inHead = await existsInHead(root, path);

  if (!mode) {
    if (inHead) {
      collection.deletions.add(path);
    }
    return;
  }
  if (mode === GIT_MODE_SYMLINK) {
    throw new Error(`Symbolic links are not supported: ${path}`);
  }
  if (mode === GIT_MODE_SUBMODULE) {
    throw new Error(`Directories and submodules are not supported: ${path}`);
  }

  // unchanged, for example the source of a copy
  if (inHead && (await gitSucceeds(['diff', '--quiet', '--cached', '--', `:(literal)${path}`], { cwd: root }))) {
    return;
  }

  if (mode === GIT_MODE_EXECUTABLE) {
    warning(`The executable bit is not preserved: ${path}`);
  }
  collection.additions.set(path, toBase64(await gitBuffer(['cat-file', 'blob', `:${path}`], { cwd: root })));
}

/**
 * Collects the files to commit from the explicit inputs and the detected Git changes.
 *
 * Explicit additions and deletions take precedence over detected changes.
 * Detected changes reflect the working tree (`all`) or the index (`staged`),
 * filtered by the file patterns.
 *
 * @param inputs - The relevant action inputs.
 * @returns The file additions and deletions, sorted by path.
 * @throws {Error} if a file is missing, a symbolic link, or a submodule, or if the
 * working directory is not the root of a Git repository when detecting changes.
 */
export async function getFilesToCommit(inputs: FilesToCommitInputs): Promise<FileChanges> {
  const { workingDirectory, additionsList, deletionsList, detectChanges, filePatterns } = inputs;
  const collection: Collection = { workingDirectory, additions: new Map(), deletions: new Set() };

  await addExplicitPaths(collection, additionsList, deletionsList);

  if (detectChanges !== 'none') {
    await assertRepositoryRoot(workingDirectory);
    const explicitPaths = new Set(collection.deletions);
    for (const path of collection.additions.keys()) {
      explicitPaths.add(path);
    }
    const candidates = await getCandidatePaths(workingDirectory, detectChanges);
    const matching = candidates.filter(path => matchesFilePatterns(path, filePatterns));
    if (matching.length < candidates.length) {
      info(`Skipped ${candidates.length - matching.length} changed path(s) that do not match "file-pattern".`);
    }
    await pMap(
      matching.filter(path => !explicitPaths.has(path)),
      async path =>
        detectChanges === 'all' ? resolveWorkingTreePath(collection, path) : resolveIndexPath(collection, path),
      { concurrency: PATH_CONCURRENCY },
    );
  }

  const additionPaths = [...collection.additions.keys()].toSorted((a, b) => a.localeCompare(b));
  const deletionPaths = [...collection.deletions].toSorted((a, b) => a.localeCompare(b));

  return {
    additions: additionPaths.map(path => ({ path, contents: collection.additions.get(path) ?? '' })),
    deletions: deletionPaths.map(path => ({ path })),
  };
}

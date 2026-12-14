import { mkdir, mkdtemp, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { env } from 'node:process';

import { getPathType, isDirectory } from '@simbo/accessible';
import { findRunnerDirectories, resolveInRunnerDirectory } from '@simbo/github-actions-utils';

import type { TargetDirectory } from './verify-release-assets.types.js';

/**
 * Checks whether an existing directory is inside the workspace or the
 * temporary directory of the runner, or is one of them.
 *
 * @param path - The absolute path of the directory.
 * @returns The path with symbolic links resolved, or `undefined` if it is outside.
 */
async function resolveAllowedDirectory(path: string): Promise<string | undefined> {
  const inside = await resolveInRunnerDirectory(path);
  if (inside) {
    return inside;
  }
  const real = await realpath(path);
  return (await findRunnerDirectories()).includes(real) ? real : undefined;
}

/**
 * Finds the nearest existing ancestor of a missing path.
 *
 * @param path - The absolute, missing path.
 * @returns The ancestor.
 */
async function findExistingAncestor(path: string): Promise<string> {
  let current = dirname(path);
  while (!(await getPathType(current))) {
    current = dirname(current);
  }
  return current;
}

/**
 * Prepares the directory to download into.
 *
 * Without the input `directory`, a new directory is created in the temporary
 * directory of the runner. A given directory must be inside the workspace or
 * the temporary directory of the runner, with symbolic links resolved; a
 * missing one is created, after its nearest existing parent was checked.
 *
 * @param input - The input `directory`; empty for a new temporary directory.
 * @returns The directory, with symbolic links resolved.
 * @throws {Error} if the path is a file or a symbolic link, or outside of the
 * workspace and the temporary directory of the runner.
 */
export async function prepareDirectory(input: string): Promise<TargetDirectory> {
  if (!input) {
    // An empty RUNNER_TEMP falls back as well, so that the directory never lands in the working directory.
    const parent = env.RUNNER_TEMP?.trim() ? env.RUNNER_TEMP : tmpdir();
    const temporary = await mkdtemp(join(parent, 'verify-release-assets-'));
    return { path: await realpath(temporary), created: temporary };
  }
  const path = resolve(input);
  const invalid = (problem: string): Error => new Error(`Invalid input "directory": "${input}" ${problem}.`);
  const outside = (): Error => invalid('is outside of the workspace and the temporary directory of the runner');
  const type = await getPathType(path);
  if (type === 'directory') {
    const resolved = await resolveAllowedDirectory(path);
    if (!resolved) {
      throw outside();
    }
    return { path: resolved, created: undefined };
  }
  if (type === 'symlink') {
    throw invalid('is a symbolic link');
  }
  if (type) {
    throw invalid('is not a directory');
  }
  const ancestor = await findExistingAncestor(path);
  // A link to a directory is followed here: it is resolved and checked below.
  if (!(await isDirectory(ancestor))) {
    throw invalid(`cannot be created, because "${ancestor}" is not a directory`);
  }
  const resolvedAncestor = await resolveAllowedDirectory(ancestor);
  if (!resolvedAncestor) {
    throw outside();
  }
  // The missing part is created below the resolved parent, so that a link cannot redirect it.
  const target = join(resolvedAncestor, relative(ancestor, path));
  const created = await mkdir(target, { recursive: true });
  return { path: target, created };
}

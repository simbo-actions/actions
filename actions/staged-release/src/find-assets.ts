import { glob, stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

import { getPathType } from '@simbo/accessible';
import { resolveInRunnerDirectory } from '@simbo/github-actions-utils';

import type { AssetFile } from './staged-release.types.js';

/**
 * Resolves asset patterns to files. Each pattern is a path or a glob pattern,
 * relative to the working directory.
 *
 * @param patterns - The paths or glob patterns.
 * @param workingDirectory - The directory patterns are resolved against.
 * @returns The files, sorted by name.
 * @throws {Error} if a pattern matches no file, a file is outside of the workspace and the temporary directory, or two files have the same name.
 */
export async function findAssets(patterns: readonly string[], workingDirectory: string): Promise<AssetFile[]> {
  const files = new Map<string, AssetFile>();

  for (const pattern of patterns) {
    let matched = 0;
    const matches = glob(pattern, { cwd: workingDirectory });
    for await (const match of matches) {
      const path = resolve(workingDirectory, match);
      // A path that cannot be read fails with its error.
      const type = await getPathType(path);
      if (type === 'symlink') {
        throw new Error(`Symbolic links are not uploaded as assets: ${path}`);
      }
      if (type !== 'file') {
        continue;
      }
      // The resolved path is used for all further access, so that it cannot be replaced by a link.
      const resolved = await resolveInRunnerDirectory(path);
      if (!resolved) {
        throw new Error(`Assets must be inside of the workspace or the temporary directory of the runner: ${path}`);
      }
      matched++;
      const name = basename(resolved);
      const existing = files.get(name);
      if (existing && existing.path !== resolved) {
        throw new Error(`Two assets have the same name "${name}": ${existing.path} and ${resolved}`);
      }
      files.set(name, { path: resolved, name, size: (await stat(resolved)).size });
    }
    if (matched === 0) {
      throw new Error(`No file found for asset pattern "${pattern}".`);
    }
  }

  return [...files.values()].toSorted((a, b) => a.name.localeCompare(b.name));
}

import { glob, stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

import { isFile, isSymbolicLink } from '@simbo/accessible';

import type { AssetFile } from './staged-release.types.js';
import { findAllowedDirectories, isInAllowedDirectory } from './workspace.js';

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
  const allowedDirectories = await findAllowedDirectories();

  for (const pattern of patterns) {
    let matched = 0;
    const matches = glob(pattern, { cwd: workingDirectory });
    for await (const match of matches) {
      const path = resolve(workingDirectory, match);
      if (await isSymbolicLink(path)) {
        throw new Error(`Symbolic links are not uploaded as assets: ${path}`);
      }
      if (!(await isFile(path))) {
        // Directories are skipped; a path that cannot be read fails with its error.
        await stat(path);
        continue;
      }
      if (!(await isInAllowedDirectory(path, allowedDirectories))) {
        throw new Error(`Assets must be inside of the workspace or the temporary directory of the runner: ${path}`);
      }
      matched++;
      const name = basename(path);
      const existing = files.get(name);
      if (existing && existing.path !== path) {
        throw new Error(`Two assets have the same name "${name}": ${existing.path} and ${path}`);
      }
      files.set(name, { path, name, size: (await stat(path)).size });
    }
    if (matched === 0) {
      throw new Error(`No file found for asset pattern "${pattern}".`);
    }
  }

  return [...files.values()].toSorted((a, b) => a.name.localeCompare(b.name));
}

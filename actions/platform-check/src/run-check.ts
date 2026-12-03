import { resolve } from 'node:path';

import { loadConfig, platformCheck, resolveRoot } from '@simbo/platform-check';

import type { CheckOutcome } from './platform-check.types.js';

/**
 * Finds the root to check from, like the CLI of the platform check: the
 * monorepo root if there is one, else the nearest directory with a
 * `package.json`, else the directory itself.
 *
 * @param workingDir - An absolute directory inside the repository.
 * @returns The absolute root.
 */
export async function findRoot(workingDir: string): Promise<string> {
  return (await resolveRoot({ workingDir }))?.path ?? workingDir;
}

/**
 * Runs the platform check with the configuration of the repository.
 * TypeScript and the data packages are loaded from the root of the repository,
 * not from the action.
 *
 * @param workingDirectory - A directory inside the repository.
 * @param configFile - The configuration file relative to the root, or an empty string to search for one.
 * @returns The root, the configuration file, and the result.
 * @throws {Error} if the configuration is invalid, a package is missing at the root, or the check fails, for example without network access.
 */
export async function runCheck(workingDirectory: string, configFile: string): Promise<CheckOutcome> {
  const root = await findRoot(resolve(workingDirectory));
  const { config, path } = await loadConfig({ cwd: root, file: configFile || undefined });
  const result = await platformCheck({ ...config, workingDir: root, dependencies: 'repository' });
  return { root, configPath: path, result };
}

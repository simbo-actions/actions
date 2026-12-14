import { join } from 'node:path';

import { isFile } from '@simbo/accessible';
import { displayPath } from '@simbo/monorepo-utils';

import { slugOf } from './select-package.js';
import { CHANGELOG_FILE, MANIFEST_FILE } from './workspace-package-constants.js';
import type { ActionOutputs, Candidate, Candidates, SelectedPackage } from './workspace-package.types.js';

/**
 * Adds the changelog to the selected package: its path, whether the file
 * exists or not, and whether it exists.
 *
 * @param pkg - The selected package.
 * @returns The package with its changelog.
 */
export async function withChangelog(pkg: Candidate): Promise<SelectedPackage> {
  const changelog = join(pkg.absolutePath, CHANGELOG_FILE);
  return { ...pkg, changelog, hasChangelog: await isFile(changelog) };
}

/**
 * Builds the outputs of the action. Names and meaning of `name`, `dir`,
 * `path`, `version`, and `private` follow the output `packages` of
 * `version-bumps`; file paths are absolute.
 *
 * @param pkg - The selected package with its changelog.
 * @param candidates - The candidates, for the root.
 * @returns The outputs, by name.
 */
export function toOutputs(pkg: SelectedPackage, candidates: Candidates): ActionOutputs {
  return {
    name: pkg.name,
    slug: slugOf(pkg.name),
    dir: pkg.isRoot ? '' : pkg.folderName,
    path: displayPath(pkg.relativePath),
    version: pkg.version ?? '',
    private: String(pkg.private),
    manifest: join(pkg.absolutePath, MANIFEST_FILE),
    changelog: pkg.changelog,
    'has-changelog': String(pkg.hasChangelog),
    root: candidates.root,
    monorepo: String(candidates.monorepo),
    'package-json': JSON.stringify(pkg.packageJson),
  };
}

import { displayPath } from '@simbo/monorepo-utils';

import type { Candidate } from './workspace-package.types.js';

/**
 * Checks that a package has the expected version, compared as text, so that
 * prerelease and build metadata count.
 *
 * @param pkg - The package.
 * @param expectVersion - The expected version without a leading `v`, or `undefined` to skip the check.
 * @throws {Error} if the package has no or another version.
 */
export function checkVersion(pkg: Candidate, expectVersion: string | undefined): void {
  if (expectVersion === undefined) return;
  const label = `${pkg.name} (${displayPath(pkg.relativePath)})`;
  if (pkg.version === undefined) {
    throw new Error(`${label} has no version, but "expect-version" is "${expectVersion}".`);
  }
  if (pkg.version !== expectVersion) {
    throw new Error(
      `${label} has the version "${pkg.version}", not "${expectVersion}" as expected by "expect-version". Bump the version before tagging, or check the tag.`,
    );
  }
}

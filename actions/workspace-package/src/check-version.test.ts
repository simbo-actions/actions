import { describe, expect, it } from 'vitest';

import { checkVersion } from './check-version.js';
import type { Candidate } from './workspace-package.types.js';

/**
 * Builds a candidate with a version.
 *
 * @param version - The version.
 * @returns The candidate.
 */
function pkg(version: string | undefined): Candidate {
  return {
    name: '@scope/a',
    version,
    private: false,
    relativePath: 'packages/a',
    absolutePath: '/repo/packages/a',
    folderName: 'a',
    isRoot: false,
    packageJson: { name: '@scope/a' },
  };
}

describe('checkVersion', () => {
  it('skips the check without an expected version', () => {
    expect(() => {
      checkVersion(pkg(undefined), undefined);
    }).not.toThrow();
  });

  it.each(['1.2.3', '1.2.3-beta.1', '1.2.3+sha.5'])('accepts the equal version "%s"', version => {
    expect(() => {
      checkVersion(pkg(version), version);
    }).not.toThrow();
  });

  it('fails for another version', () => {
    expect(() => {
      checkVersion(pkg('1.2.2'), '1.2.3');
    }).toThrow(
      '@scope/a (packages/a) has the version "1.2.2", not "1.2.3" as expected by "expect-version". Bump the version before tagging, or check the tag.',
    );
  });

  it('counts build metadata', () => {
    expect(() => {
      checkVersion(pkg('1.2.3'), '1.2.3+sha.5');
    }).toThrow('has the version "1.2.3", not "1.2.3+sha.5"');
  });

  it('fails without a version', () => {
    expect(() => {
      checkVersion(pkg(undefined), '1.2.3');
    }).toThrow('@scope/a (packages/a) has no version, but "expect-version" is "1.2.3".');
  });

  it('names the root package by "."', () => {
    expect(() => {
      checkVersion({ ...pkg('1.0.0'), relativePath: '', isRoot: true }, '2.0.0');
    }).toThrow('@scope/a (.) has the version');
  });
});

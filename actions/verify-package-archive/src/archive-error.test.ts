import {
  ArchiveReadError,
  ChecksumMismatchError,
  ChecksumsFormatError,
  IdentityMismatchError,
  WorkspaceNotFoundError,
  WorkspaceRangeError,
} from '@simbo/package-archive';
import { describe, expect, it } from 'vitest';

import { toActionError } from './archive-error.js';
import type { ParsedActionInputs } from './verify-package-archive.types.js';

const inputs: ParsedActionInputs = {
  directory: 'release',
  name: '@scope/name',
  version: '1.2.3',
  archive: 'scope-name-1.2.3.tgz',
  archiveDerived: true,
};
const directory = '/work/release';
const archive = '/work/release/scope-name-1.2.3.tgz';

/**
 * Converts an error and checks that the original is the cause.
 *
 * @param error - The error of the library.
 * @param parsed - The action inputs.
 * @returns The message of the converted error.
 */
function convert(error: Error, parsed = inputs): string {
  const converted = toActionError(error, parsed, directory) as Error;
  expect(converted.cause).toBe(error);
  return converted.message;
}

describe('toActionError', () => {
  it('names the directory for an invalid SHA256SUMS', () => {
    const error = new ChecksumsFormatError(
      'Invalid /work/release/SHA256SUMS: expected exactly one archive, found 2 entries.',
      '/work/release/SHA256SUMS',
    );
    expect(convert(error)).toBe(
      'Invalid /work/release/SHA256SUMS: expected exactly one archive, found 2 entries. The input "directory" must contain the archive and a SHA256SUMS with exactly one line for it, as "sha256sum" writes it.',
    );
  });

  it('names "name" and "version" for another archive name derived from them', () => {
    const error = new IdentityMismatchError('archive', 'archive', 'scope-name-1.2.3.tgz', 'other-1.0.0.tgz');
    expect(convert(error)).toBe(
      '/work/release/SHA256SUMS lists "other-1.0.0.tgz", expected "scope-name-1.2.3.tgz". The name is derived from the inputs "name" and "version" as "pnpm pack" names archives; check them, or set the input "archive".',
    );
  });

  it('names "archive" for another archive name that was given', () => {
    const error = new IdentityMismatchError('archive', 'archive', 'custom.tgz', 'other.tgz');
    expect(convert(error, { ...inputs, archive: 'custom.tgz', archiveDerived: false })).toBe(
      '/work/release/SHA256SUMS lists "other.tgz", expected "custom.tgz". Check the input "archive".',
    );
  });

  it('names "name" for another package name', () => {
    const error = new IdentityMismatchError('archive', 'name', '@scope/name', '@scope/other');
    expect(convert(error)).toBe(
      `The archive ${archive} has the name "@scope/other", expected "@scope/name". Check the input "name".`,
    );
  });

  it('describes a missing name', () => {
    const error = new IdentityMismatchError('archive', 'name', '@scope/name', undefined);
    expect(convert(error)).toBe(`The archive ${archive} has no name, expected "@scope/name". Check the input "name".`);
  });

  it('names "version" for another version and mentions build metadata', () => {
    const error = new IdentityMismatchError('archive', 'version', '1.2.3', 4);
    expect(convert(error)).toBe(
      `The archive ${archive} has the version 4, expected "1.2.3". Check the input "version". Build metadata, such as "+sha.5", is ignored.`,
    );
  });

  it('explains a checksum mismatch', () => {
    const error = new ChecksumMismatchError(archive, 'a'.repeat(64), 'b'.repeat(64));
    expect(convert(error)).toBe(
      `The archive ${archive} does not match SHA256SUMS: expected ${'a'.repeat(64)}, got ${'b'.repeat(64)}. The archive changed after SHA256SUMS was written; pack or download it again.`,
    );
  });

  it('explains a workspace range', () => {
    const error = new WorkspaceRangeError('peerDependencies', 'other', 'workspace:*');
    expect(convert(error)).toBe(
      `The archive ${archive} has the range "workspace:*" for "other" in "peerDependencies", which resolves only inside its monorepo. Pack it with "pnpm pack", which replaces "workspace:" ranges.`,
    );
  });

  it('names the directory for an archive that cannot be read', () => {
    const error = new ArchiveReadError(`Cannot read package/package.json from ${archive}.`, archive);
    expect(convert(error)).toBe(
      `Cannot read package/package.json from ${archive}. Check that the input "directory" contains a package archive of "pnpm pack".`,
    );
  });

  it('explains a missing archive', () => {
    const cause = Object.assign(new Error('ENOENT: no such file'), { code: 'ENOENT' });
    const error = new ArchiveReadError(`Cannot read the archive ${archive}.`, archive, cause);
    expect(convert(error)).toBe(
      `SHA256SUMS lists the archive ${archive}, but the file is missing. Put the archive into the input "directory" too, for example by downloading "*.tgz" with the release assets.`,
    );
  });

  it('keeps the hint for other read errors with a code', () => {
    const cause = Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' });
    const error = new ArchiveReadError(`Cannot read the archive ${archive}.`, archive, cause);
    expect(convert(error)).toBe(
      `Cannot read the archive ${archive}. Check that the input "directory" contains a package archive of "pnpm pack".`,
    );
  });

  it.each([new Error('unexpected'), new WorkspaceNotFoundError('name', undefined), 'text'])(
    'returns other errors unchanged: %s',
    error => {
      expect(toActionError(error, inputs, directory)).toBe(error);
    },
  );
});

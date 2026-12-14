import { join } from 'node:path';

import {
  ArchiveReadError,
  ChecksumMismatchError,
  ChecksumsFormatError,
  IdentityMismatchError,
  WorkspaceRangeError,
} from '@simbo/package-archive';

import type { ParsedActionInputs } from './verify-package-archive.types.js';

/**
 * Describes a value read from the archive manifest for an error message.
 *
 * @param field - The field, such as `name`.
 * @param value - The value, `undefined` if it is missing.
 * @returns For example `has the name "x"` or `has no name`.
 */
function describeValue(field: string, value: unknown): string {
  return value === undefined ? `has no ${field}` : `has the ${field} ${JSON.stringify(value)}`;
}

/**
 * Gets the message for an identity mismatch, with the input to check.
 *
 * @param error - The error.
 * @param inputs - The action inputs.
 * @param directory - The resolved directory.
 * @returns The message.
 */
function identityMessage(error: IdentityMismatchError, inputs: ParsedActionInputs, directory: string): string {
  const { field, expected, actual } = error;
  if (field === 'archive') {
    const listed = `${join(directory, 'SHA256SUMS')} lists ${JSON.stringify(actual)}, expected "${expected}".`;
    return inputs.archiveDerived
      ? `${listed} The name is derived from the inputs "name" and "version" as "pnpm pack" names archives; check them, or set the input "archive".`
      : `${listed} Check the input "archive".`;
  }
  const hint = field === 'version' ? ' Build metadata, such as "+sha.5", is ignored.' : '';
  return `The archive ${join(directory, inputs.archive)} ${describeValue(field, actual)}, expected "${expected}". Check the input "${field}".${hint}`;
}

/**
 * Gets the message for an archive that cannot be read.
 *
 * @param error - The error.
 * @returns The message, which explains a missing archive.
 */
function readMessage(error: ArchiveReadError): string {
  const { cause } = error;
  return cause instanceof Error && 'code' in cause && cause.code === 'ENOENT'
    ? `SHA256SUMS lists the archive ${error.archive}, but the file is missing. Put the archive into the input "directory" too, for example by downloading "*.tgz" with the release assets.`
    : `${error.message} Check that the input "directory" contains a package archive of "pnpm pack".`;
}

/**
 * Turns an error of `@simbo/package-archive` into a message for the author of
 * the workflow: what does not match, and which input or step to check.
 *
 * @param error - The error thrown while verifying.
 * @param inputs - The action inputs.
 * @param directory - The resolved directory.
 * @returns The error to fail with, with the original error as cause; errors of
 * other kinds are returned unchanged.
 */
export function toActionError(error: unknown, inputs: ParsedActionInputs, directory: string): unknown {
  const path = join(directory, inputs.archive);
  let message: string;
  if (error instanceof ChecksumsFormatError) {
    message = `${error.message} The input "directory" must contain the archive and a SHA256SUMS with exactly one line for it, as "sha256sum" writes it.`;
  } else if (error instanceof IdentityMismatchError) {
    message = identityMessage(error, inputs, directory);
  } else if (error instanceof ChecksumMismatchError) {
    message = `The archive ${error.archive} does not match SHA256SUMS: expected ${error.expected}, got ${error.actual}. The archive changed after SHA256SUMS was written; pack or download it again.`;
  } else if (error instanceof WorkspaceRangeError) {
    message = `The archive ${path} has the range "${error.range}" for "${error.dependency}" in "${error.field}", which resolves only inside its monorepo. Pack it with "pnpm pack", which replaces "workspace:" ranges.`;
  } else if (error instanceof ArchiveReadError) {
    message = readMessage(error);
  } else {
    return error;
  }
  return new Error(message, { cause: error });
}

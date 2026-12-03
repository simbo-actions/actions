import { ReleaseTagError, TagTemplateError } from '@simbo/release-tag';

import type { WorkflowRef } from './parse-release-tag.types.js';

/**
 * Turns an error of `@simbo/release-tag` into a message for the author of the
 * workflow: it names the input and adds a hint where one helps.
 *
 * @param error - The error thrown while parsing.
 * @param tag - The input "tag", as given.
 * @param ref - The ref the workflow runs for.
 * @returns The error to fail with; errors of other kinds are returned unchanged.
 */
export function toInputError(error: unknown, tag: string, ref: WorkflowRef): unknown {
  if (error instanceof TagTemplateError) {
    return new Error(`Invalid input "tag-format": ${error.message}`, { cause: error });
  }
  if (!(error instanceof ReleaseTagError)) {
    return error;
  }
  return new Error(`Invalid input "tag": ${error.message}${hint(error, tag, ref)}`, { cause: error });
}

/**
 * Gets the hint for an invalid tag.
 *
 * @param error - The error of the tag.
 * @param tag - The input "tag", as given.
 * @param ref - The ref the workflow runs for.
 * @returns The hint with a leading space, or an empty string.
 */
function hint(error: ReleaseTagError, tag: string, ref: WorkflowRef): string {
  if (error.reason === 'empty') {
    return ' Run the workflow for a tag, or pass one, for example "tag: v1.2.3".';
  }
  if (error.reason === 'prerelease') {
    return ' Set "allow-prerelease: true" to accept it.';
  }
  return isBranchRef(tag.trim(), ref)
    ? ` The workflow runs for the branch "${ref.name}", not a tag; pass the tag with the input "tag".`
    : '';
}

/**
 * Checks whether a tag is the branch the workflow runs for, by its short name
 * (the default `github.ref_name`) or its full ref (`github.ref`).
 *
 * @param tag - The trimmed input "tag".
 * @param ref - The ref the workflow runs for.
 * @returns Whether the tag is that branch.
 */
function isBranchRef(tag: string, ref: WorkflowRef): boolean {
  return ref.type === 'branch' && (tag === ref.name || tag === `refs/heads/${ref.name}`);
}

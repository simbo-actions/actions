import { ChangelogSectionError, getChangelogSection, type ChangelogSection } from '@simbo/changelog-utils';

import type { ParsedActionInputs } from './changelog-section.types.js';

/**
 * Explains a failed search in the terms of the action: with the path of the
 * changelog, the input to change, and how to fix it.
 *
 * @param error - The error of `@simbo/changelog-utils`.
 * @param file - The path of the changelog.
 * @returns The message.
 */
function explain(error: ChangelogSectionError, file: string): string {
  const { reason, version, lines } = error;
  switch (reason) {
    case 'invalid-version': {
      return `Invalid input "version": "${version}" is not a version (expected for example "1.2.3", "v1.2.3", or "Unreleased").`;
    }
    case 'missing': {
      return `${file} has no section for version ${version}. Add a heading like "## ${version}" with the release notes.`;
    }
    case 'empty': {
      return `The section for version ${version} in ${file} (line ${lines.join(', ')}) is empty. Add the release notes below the heading.`;
    }
    default: {
      // duplicate
      return `${file} has several sections for version ${version} (lines ${lines.join(', ')}). Remove the duplicate, or set "heading-level".`;
    }
  }
}

/**
 * Finds the section of a version in a changelog.
 *
 * @param changelog - The text of the changelog.
 * @param inputs - The parsed action inputs.
 * @returns The section, with a body that is not empty.
 * @throws {Error} if the version is invalid, or the changelog has no, an empty, or more than one section for it; the error of `@simbo/changelog-utils` is its cause.
 */
export function findSection(changelog: string, inputs: ParsedActionInputs): ChangelogSection {
  try {
    return getChangelogSection(changelog, inputs.version, { headingLevel: inputs.headingLevel });
  } catch (error) {
    if (error instanceof ChangelogSectionError) {
      throw new Error(explain(error, inputs.file), { cause: error });
    }
    throw error;
  }
}

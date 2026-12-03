import type { ChangelogSectionOptions } from '@simbo/changelog-utils';

/**
 * Parsed inputs for the changelog-section action.
 */
export interface ParsedActionInputs {
  /**
   * The version whose section to read, as given.
   */
  version: string;

  /**
   * The path of the changelog, as given.
   */
  file: string;

  /**
   * The level of the version headings.
   */
  headingLevel: NonNullable<ChangelogSectionOptions['headingLevel']>;
}

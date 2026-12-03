/**
 * Parsed inputs for the changesets-status action.
 */
export interface ParsedActionInputs {
  /**
   * A directory inside the repository.
   */
  workingDirectory: string;

  /**
   * The ref to compare with, or `undefined` to count all changesets.
   */
  since: string | undefined;

  /**
   * Whether problems fail the action.
   */
  failOnProblems: boolean;
}

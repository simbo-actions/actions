/**
 * Parsed inputs for the verify-package-archive action.
 */
export interface ParsedActionInputs {
  /**
   * The input `directory`, as given.
   */
  directory: string;

  /**
   * The expected package name.
   */
  name: string;

  /**
   * The expected package version, possibly with build metadata.
   */
  version: string;

  /**
   * The expected file name of the archive.
   */
  archive: string;

  /**
   * Whether the archive name was derived from `name` and `version`.
   */
  archiveDerived: boolean;
}

/**
 * The outputs of the action.
 */
export interface ActionOutputs {
  archive: string;
  digest: string;
  private: string;
  name: string;
  version: string;
}

/**
 * Parsed inputs for the parse-release-tag action.
 */
export interface ParsedActionInputs {
  /**
   * The tag to parse, as given; `@simbo/release-tag` trims it and removes a leading `refs/tags/`.
   */
  tag: string;

  /**
   * The tag template, for example `v{version}` or `{name}/v{version}`.
   */
  tagFormat: string;

  /**
   * Whether to accept versions with a prerelease, like `1.2.3-beta.1`.
   */
  allowPrerelease: boolean;
}

/**
 * The ref the workflow runs for, from `GITHUB_REF_TYPE` and `GITHUB_REF_NAME`.
 */
export interface WorkflowRef {
  /**
   * The type of the ref: `branch`, `tag`, or empty if unknown.
   */
  type: string;

  /**
   * The short name of the ref, for example `main` or `v1.2.3`.
   */
  name: string;
}

/**
 * The outputs of the action, by output name.
 */
export interface ActionOutputs {
  tag: string;
  version: string;
  major: string;
  minor: string;
  patch: string;
  prerelease: string;
  'prerelease-id': string;
  'is-prerelease': string;
  build: string;
  name: string;
  slug: string;
  dir: string;
}

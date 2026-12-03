import type { REQUIRE_MODES } from './changesets-required-constants.js';

/**
 * When a changeset is required: for changed packages, or always.
 */
export type RequireMode = (typeof REQUIRE_MODES)[number];

/**
 * Why a changeset is required or not.
 */
export type Reason = 'changed-packages' | 'always' | 'no-changed-packages' | 'exempt-author' | 'exempt-label';

/**
 * Parsed inputs for the changesets-required action.
 */
export interface ParsedActionInputs {
  /**
   * A directory inside the repository.
   */
  workingDirectory: string;

  /**
   * The ref to compare with, or an empty string for the base of the pull request.
   */
  base: string;

  /**
   * When a changeset is required.
   */
  require: RequireMode;

  /**
   * Pull request authors that need no changeset.
   */
  exemptAuthors: string[];

  /**
   * Pull request labels that exempt a pull request.
   */
  exemptLabels: string[];

  /**
   * Whether a changeset that releases nothing satisfies the requirement.
   */
  allowEmpty: boolean;

  /**
   * Whether an unsatisfied requirement fails the action.
   */
  failOnUnsatisfied: boolean;
}

/**
 * The parts of the workflow event that the action reads.
 */
export interface PullRequestContext {
  /**
   * The ref to compare with by default: `origin/<base branch>` of a pull
   * request, the base SHA of a merge group, or an empty string for other events.
   */
  defaultBase: string;

  /**
   * The login of the pull request author, or an empty string outside pull requests.
   */
  author: string;

  /**
   * The login of the user that triggered the workflow run.
   */
  actor: string;

  /**
   * The names of the pull request labels.
   */
  labels: string[];
}

/**
 * The decision whether a changeset is required and whether it is there.
 */
export interface Requirement {
  /**
   * Whether a changeset is required.
   */
  required: boolean;

  /**
   * Whether the requirement is satisfied; always `true` if no changeset is required.
   */
  satisfied: boolean;

  /**
   * Why a changeset is required or not.
   */
  reason: Reason;

  /**
   * The changed packages that Changesets would version, with their changed files.
   */
  packages: { name: string; files: string[] }[];

  /**
   * The valid changeset files added or changed since the base.
   */
  addedFiles: string[];

  /**
   * The invalid changeset files added or changed since the base.
   */
  invalidFiles: string[];

  /**
   * Whether the added changesets release at least one package.
   */
  releasing: boolean;
}

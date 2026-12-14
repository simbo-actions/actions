import type { ChangesetStatus, ConsumedChangesetMatch, PackageRequiringChangesets } from '@simbo/changesets-utils';

import type { REQUIRE_MODES } from './changesets-policy-constants.js';

/**
 * When a changeset is required: for changed packages, always, or never.
 */
export type RequireMode = (typeof REQUIRE_MODES)[number];

/**
 * Why a changeset is required or not.
 */
export type Reason =
  'changed-packages' | 'always' | 'never' | 'no-changed-packages' | 'exempt-author' | 'exempt-label' | 'no-base';

/**
 * The rules of the policy that a violation can break.
 */
export type Rule = 'invalid' | 'missing' | 'consumed' | 'unreleased-base';

/**
 * Parsed inputs for the changesets-policy action.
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
   * Whether a changeset that exists on the base and is only changed satisfies
   * the requirement.
   */
  allowChanged: boolean;

  /**
   * Whether consumed changesets violate the policy.
   */
  forbidConsumed: boolean;

  /**
   * How a consumed changeset is recognized: by its path and contents, or by its path alone.
   */
  consumedMatch: ConsumedChangesetMatch;

  /**
   * The patterns of base branches that must have no unreleased changesets.
   */
  releasedBranches: string[];

  /**
   * Whether a violation fails the action.
   */
  failOnViolations: boolean;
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
   * The name of the base branch of a pull request or merge group, or an empty
   * string for other events.
   */
  baseBranch: string;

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
 * A violation of the policy.
 */
export interface Violation {
  /**
   * The rule that is broken.
   */
  rule: Rule;

  /**
   * What is wrong and how to fix it.
   */
  message: string;

  /**
   * The file the violation refers to, relative to the root, if any.
   */
  file?: string;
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
  packages: Pick<PackageRequiringChangesets, 'name' | 'files'>[];

  /**
   * The changesets that count for the requirement: valid, not consumed, added
   * or, if allowed, changed.
   */
  countingFiles: string[];

  /**
   * Whether the counting changesets release at least one package.
   */
  releasing: boolean;
}

/**
 * The result of the check whether the base is released.
 */
export interface BaseCheck {
  /**
   * The pending changeset files of the base that are still pending at `HEAD`.
   */
  unreleased: string[];

  /**
   * The pending changeset files of the base that `HEAD` removes without
   * changing the versions of their packages.
   */
  dropped: string[];

  /**
   * The number of problems of the changesets on the base or at `HEAD`, which
   * keep the base from being checked.
   */
  problems: number;
}

/**
 * The result of the policy.
 */
export interface PolicyResult {
  /**
   * The ref compared with, or an empty string without a base.
   */
  base: string;

  /**
   * The status of the changesets, added or changed since the base if there is one.
   */
  status: ChangesetStatus;

  /**
   * The requirement of a changeset.
   */
  requirement: Requirement;

  /**
   * Whether consumed changesets were looked for.
   */
  consumedChecked: boolean;

  /**
   * The changeset files that a release consumed already.
   */
  consumedFiles: string[];

  /**
   * The pending changeset files of the base that are still pending at `HEAD`,
   * if the base branch must be released and is checked.
   */
  unreleasedBaseFiles: string[];

  /**
   * The pending changeset files of the base that `HEAD` removes without
   * releasing their packages, if the base branch must be released and is
   * checked.
   */
  droppedBaseFiles: string[];

  /**
   * The number of problems of the changesets on the base or at `HEAD`, which
   * keep the base from being checked; 0 if it is checked or not to be checked.
   */
  baseProblems: number;

  /**
   * The base branch, if it must be released; otherwise an empty string.
   */
  releasedBranch: string;

  /**
   * The violations of the policy.
   */
  violations: Violation[];
}

import type { PlatformCheckResult } from '@simbo/platform-check';

/**
 * The result of the action.
 */
export type CheckStatus = 'current' | 'findings' | 'error';

/**
 * What the action did with the issue; `failed` if an API request failed.
 */
export type IssueAction = 'created' | 'updated' | 'closed' | 'failed' | 'none';

/**
 * What the action did with the issue, and the URL of the issue it changed;
 * empty if it changed none.
 */
export interface IssueResult {
  action: IssueAction;
  url: string;
}

/**
 * Parsed inputs for the platform-check action.
 */
export interface ParsedActionInputs {
  workingDirectory: string;
  config: string;
  token: string;
  owner: string;
  repo: string;
  issue: boolean;
  issueTitle: string;
  issueAuthor: string;
  issueLabel: string;
  issueNote: string;
  failOnFindings: boolean;
}

/**
 * The outcome of a platform check.
 */
export interface CheckOutcome {
  /**
   * The absolute path of the root the check ran from.
   */
  root: string;

  /**
   * The configuration file relative to the root, or `undefined` for the defaults.
   */
  configPath: string | undefined;

  /**
   * The result of the check.
   */
  result: PlatformCheckResult;
}

/**
 * An issue as returned by the GitHub API.
 */
export interface Issue {
  number: number;
  title: string;
  html_url: string;
  user?: { login: string } | null;
  pull_request?: unknown;
}

/**
 * The link to the workflow run and the date of the check, for issue texts.
 */
export interface RunInfo {
  date: string;
  url: string;
}

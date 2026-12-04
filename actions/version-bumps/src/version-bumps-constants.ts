/**
 * The default tag template, for single-package repositories.
 */
export const DEFAULT_TAG_FORMAT = 'v{version}';

/**
 * The default revision to compare with: the last commit, before the bump is committed.
 */
export const DEFAULT_BASE = 'HEAD';

/**
 * The length of a commit SHA in messages and the summary, as Git abbreviates it.
 */
export const SHORT_SHA_LENGTH = 7;

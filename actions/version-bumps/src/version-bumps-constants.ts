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

/**
 * The number of packages whose manifest at the base is read at the same time;
 * each read runs two Git processes.
 */
export const BASE_READ_CONCURRENCY = 8;

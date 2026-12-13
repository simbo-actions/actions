/**
 * The largest checksums file the action reads, in bytes (1 MiB).
 */
export const CHECKSUMS_MAX_SIZE = 1_048_576;

/**
 * Number of assets per page when listing the assets of a release.
 */
export const ASSETS_PER_PAGE = 100;

/**
 * The most asset names an error message lists.
 */
export const MAX_LISTED_ASSETS = 10;

/**
 * The number of hexadecimal characters of a digest shown in the job summary.
 */
export const SHORT_DIGEST_LENGTH = 12;

/**
 * The prefix of a SHA-256 digest in the GitHub API.
 */
export const SHA256_DIGEST_PREFIX = 'sha256:';

/**
 * Options for marking a release as latest.
 */
export const MAKE_LATEST_OPTIONS = ['true', 'false', 'legacy'] as const;

/**
 * Options for a tag that is already released.
 */
export const IF_RELEASED_OPTIONS = ['error', 'skip'] as const;

/**
 * Number of releases per page when listing releases.
 */
export const RELEASES_PER_PAGE = 100;

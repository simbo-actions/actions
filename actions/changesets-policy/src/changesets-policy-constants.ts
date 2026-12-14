import type { ConsumedChangesetMatch } from '@simbo/changesets-utils';

/**
 * The values of the input "require".
 */
export const REQUIRE_MODES = ['changed-packages', 'always', 'never'] as const;

/**
 * The values of the input "consumed-match".
 */
export const CONSUMED_MATCHES = ['contents', 'path'] as const satisfies readonly ConsumedChangesetMatch[];

/**
 * The most triggering files named per package in the failure message.
 */
export const MAX_FILES_IN_MESSAGE = 5;

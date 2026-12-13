import { env } from 'node:process';

import { readEventPayload } from '@simbo/github-actions-utils';
import { readEventString, readEventValue } from '@simbo/github-utils';

import type { ParsedActionInputs } from './verify-release-assets.types.js';

/**
 * Reads the ID of the release that triggered the workflow, if it is the
 * release the action reads: the event is `release`, and the repository and
 * the tag are those of the event.
 *
 * @param inputs - The action inputs.
 * @returns The release ID, or `undefined` for another event, repository, or tag.
 * @throws {Error} if the event payload cannot be read.
 */
export async function readTriggeringReleaseId(inputs: ParsedActionInputs): Promise<number | undefined> {
  const { owner, repo } = inputs.repository;
  if (
    env.GITHUB_EVENT_NAME !== 'release' ||
    `${owner}/${repo}`.toLowerCase() !== env.GITHUB_REPOSITORY?.toLowerCase()
  ) {
    return undefined;
  }
  const payload = await readEventPayload();
  const id = readEventValue(payload, 'release', 'id');
  return typeof id === 'number' && readEventString(payload, 'release', 'tag_name') === inputs.tag ? id : undefined;
}

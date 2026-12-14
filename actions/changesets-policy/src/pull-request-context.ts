import { readEventPayload } from '@simbo/github-actions-utils';
import { readEventString, readEventValue } from '@simbo/github-utils';

import type { PullRequestContext } from './changesets-policy.types.js';

/**
 * Reads the pull request or merge group of the workflow event: its base,
 * author, and labels, and the actor of the run.
 *
 * The base of a pull request is the remote-tracking branch of its base branch,
 * not the base SHA of the event: the checkout merges the current base branch,
 * while the SHA is the base at the time of the event and is stale when the base
 * branch moved since, for example on a re-run. A merge group has a base SHA of
 * its own, which is current.
 *
 * @param env - The environment of the runner.
 * @returns The context; outside pull requests, author and labels are empty, and outside pull requests and merge groups also the base.
 * @throws {Error} if the event payload cannot be read or is not a JSON object.
 */
export async function readPullRequestContext(env: NodeJS.ProcessEnv): Promise<PullRequestContext> {
  const payload = await readEventPayload(env);
  const labels = readEventValue(payload, 'pull_request', 'labels');
  const baseRef = readEventString(payload, 'pull_request', 'base', 'ref');
  const mergeGroupRef = readEventString(payload, 'merge_group', 'base_ref').replace(/^refs\/heads\//, '');
  return {
    defaultBase: baseRef ? `origin/${baseRef}` : readEventString(payload, 'merge_group', 'base_sha'),
    baseBranch: baseRef || mergeGroupRef,
    author: readEventString(payload, 'pull_request', 'user', 'login'),
    actor: env.GITHUB_ACTOR ?? '',
    labels: Array.isArray(labels) ? labels.map(label => readEventString(label, 'name')).filter(Boolean) : [],
  };
}

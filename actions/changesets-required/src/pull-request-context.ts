import { readFile } from 'node:fs/promises';

import type { PullRequestContext } from './changesets-required.types.js';

/**
 * Reads a nested value from an event payload.
 *
 * @param payload - The payload.
 * @param path - The keys of the value.
 * @returns The value, or `undefined` if it is missing.
 */
function readValue(payload: unknown, ...path: string[]): unknown {
  let value = payload;
  for (const key of path) {
    value = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;
  }
  return value;
}

/**
 * Reads a nested string from an event payload.
 *
 * @param payload - The payload.
 * @param path - The keys of the value.
 * @returns The string, or an empty string if it is missing.
 */
function readString(payload: unknown, ...path: string[]): string {
  const value = readValue(payload, ...path);
  return typeof value === 'string' ? value : '';
}

/**
 * Reads the pull request of the workflow event: its base, author, and labels,
 * and the actor of the run.
 *
 * The base of a pull request is the remote-tracking branch of its base branch,
 * not the base SHA of the event: the checkout merges the current base branch,
 * while the SHA is the base at the time of the event and is stale when the base
 * branch moved since, for example on a re-run. A merge group has a base SHA of
 * its own, which is current.
 *
 * @param env - The environment of the runner.
 * @returns The context; outside pull requests, author and labels are empty, and outside pull requests and merge groups also the base.
 * @throws {Error} if the event payload cannot be read.
 */
export async function readPullRequestContext(env: NodeJS.ProcessEnv): Promise<PullRequestContext> {
  const payload: unknown = env.GITHUB_EVENT_PATH ? JSON.parse(await readFile(env.GITHUB_EVENT_PATH, 'utf8')) : {};
  const labels = readValue(payload, 'pull_request', 'labels');
  const baseRef = readString(payload, 'pull_request', 'base', 'ref');
  return {
    defaultBase: baseRef ? `origin/${baseRef}` : readString(payload, 'merge_group', 'base_sha'),
    author: readString(payload, 'pull_request', 'user', 'login'),
    actor: env.GITHUB_ACTOR ?? '',
    labels: Array.isArray(labels) ? labels.map(label => readString(label, 'name')).filter(Boolean) : [],
  };
}

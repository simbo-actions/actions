import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readPullRequestContext } from './pull-request-context.js';

let directory: string;

/**
 * Writes an event payload to a file.
 *
 * @param name - The file name.
 * @param payload - The payload.
 * @returns The path of the file.
 */
async function writeEvent(name: string, payload: unknown): Promise<string> {
  const path = join(directory, name);
  await writeFile(path, JSON.stringify(payload));
  return path;
}

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'changesets-policy-'));
});

afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

describe('readPullRequestContext', () => {
  it('reads base, author, and labels of a pull request, and the actor', async () => {
    const path = await writeEvent('pull-request.json', {
      pull_request: {
        base: { ref: 'main', sha: 'abc123' },
        user: { login: 'dependabot[bot]' },
        labels: [{ name: 'dependencies' }, { name: 'no-release' }, {}],
      },
    });
    expect(await readPullRequestContext({ GITHUB_EVENT_PATH: path, GITHUB_ACTOR: 'dependabot[bot]' })).toEqual({
      defaultBase: 'origin/main',
      baseBranch: 'main',
      author: 'dependabot[bot]',
      actor: 'dependabot[bot]',
      labels: ['dependencies', 'no-release'],
    });
  });

  it('returns empty values outside pull requests', async () => {
    const path = await writeEvent('push.json', { ref: 'refs/heads/main', pull_request: { labels: 'none' } });
    expect(await readPullRequestContext({ GITHUB_EVENT_PATH: path })).toEqual({
      defaultBase: '',
      baseBranch: '',
      author: '',
      actor: '',
      labels: [],
    });
  });

  it('reads the base SHA of a merge group', async () => {
    const path = await writeEvent('merge-group.json', {
      merge_group: { base_ref: 'refs/heads/main', base_sha: 'def456', head_sha: 'abc123' },
    });
    expect(await readPullRequestContext({ GITHUB_EVENT_PATH: path, GITHUB_ACTOR: 'someone' })).toEqual({
      defaultBase: 'def456',
      baseBranch: 'main',
      author: '',
      actor: 'someone',
      labels: [],
    });
  });

  it('returns empty values without an event', async () => {
    expect(await readPullRequestContext({ GITHUB_ACTOR: 'someone' })).toEqual({
      defaultBase: '',
      baseBranch: '',
      author: '',
      actor: 'someone',
      labels: [],
    });
  });
});

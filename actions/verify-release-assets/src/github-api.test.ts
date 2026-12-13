import { describe, expect, it, vi } from 'vitest';

import { getReleaseByTag, listReleaseAssets, type Octokit } from './github-api.js';

const repository = { owner: 'owner', repo: 'repo' };

/**
 * Creates an HTTP error like Octokit does.
 *
 * @param status - The HTTP status.
 * @returns The error.
 */
function httpError(status: number): Error & { status: number } {
  return Object.assign(new Error(`HTTP ${status}`), { status });
}

/**
 * Creates a fake Octokit client.
 *
 * @param getReleaseByTagMock - The mock of `rest.repos.getReleaseByTag`.
 * @param pages - The result of `paginate`.
 * @returns The fake client.
 */
function fakeOctokit(getReleaseByTagMock = vi.fn(), pages: unknown[] = []): Octokit {
  return {
    paginate: vi.fn().mockResolvedValue(pages),
    rest: { repos: { getReleaseByTag: getReleaseByTagMock, listReleaseAssets: vi.fn() } },
  } as unknown as Octokit;
}

describe('getReleaseByTag', () => {
  it('returns the release of the tag', async () => {
    const request = vi.fn().mockResolvedValue({ data: { id: 1 } });
    expect(await getReleaseByTag(fakeOctokit(request), repository, 'v1.0.0')).toEqual({ id: 1 });
    expect(request).toHaveBeenCalledWith({ owner: 'owner', repo: 'repo', tag: 'v1.0.0' });
  });

  it('returns nothing for a tag without published release', async () => {
    const request = vi.fn().mockRejectedValue(httpError(404));
    expect(await getReleaseByTag(fakeOctokit(request), repository, 'v1.0.0')).toBeUndefined();
  });

  it('passes on other errors', async () => {
    const request = vi.fn().mockRejectedValue(httpError(500));
    await expect(getReleaseByTag(fakeOctokit(request), repository, 'v1.0.0')).rejects.toThrow('HTTP 500');
  });
});

describe('listReleaseAssets', () => {
  it('lists all pages of assets', async () => {
    const octokit = fakeOctokit(vi.fn(), [{ name: 'a' }, { name: 'b' }]);
    expect(await listReleaseAssets(octokit, repository, 7)).toEqual([{ name: 'a' }, { name: 'b' }]);
    expect(octokit.paginate).toHaveBeenCalledWith(octokit.rest.repos.listReleaseAssets, {
      owner: 'owner',
      repo: 'repo',
      release_id: 7,
      per_page: 100,
    });
  });
});

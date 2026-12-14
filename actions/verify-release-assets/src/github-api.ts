import { ignoreNotFound, type Octokit } from '@simbo/github-actions-octokit';
import type { Repository } from '@simbo/github-utils';

import { ASSETS_PER_PAGE } from './verify-release-assets-constants.js';
import type { Release, ReleaseAsset } from './verify-release-assets.types.js';

export type { Octokit } from '@simbo/github-actions-octokit';

/**
 * Reads the published release of a tag. The API returns no drafts.
 *
 * @param octokit - The Octokit client.
 * @param repository - The repository.
 * @param tag - The tag name.
 * @returns The release, or `undefined` if the tag has no published release.
 */
export async function getReleaseByTag(
  octokit: Octokit,
  repository: Repository,
  tag: string,
): Promise<Release | undefined> {
  const response = await ignoreNotFound(octokit.rest.repos.getReleaseByTag({ ...repository, tag }));
  return response?.data;
}

/**
 * Lists all assets of a release.
 *
 * The release object embeds its assets too, but GitHub does not document
 * whether that list is complete for up to 1000 assets; the paginated endpoint
 * is, and an incomplete list would let a missing asset or checksum go unnoticed.
 *
 * @param octokit - The Octokit client.
 * @param repository - The repository.
 * @param releaseId - The release ID.
 * @returns The assets.
 */
export async function listReleaseAssets(
  octokit: Octokit,
  repository: Repository,
  releaseId: number,
): Promise<ReleaseAsset[]> {
  return await octokit.paginate(octokit.rest.repos.listReleaseAssets, {
    ...repository,
    release_id: releaseId,
    per_page: ASSETS_PER_PAGE,
  });
}

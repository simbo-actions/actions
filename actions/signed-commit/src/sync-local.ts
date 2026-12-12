import { info, warning } from '@actions/core';
import { git, gitSucceeds } from '@simbo/git-exec';
import { findGitRepositoryRoot } from '@simbo/git-repository';

import { getHeadOid } from './git.js';
import type { TagType } from './signed-commit.types.js';

/**
 * Brings a local checkout up to date with a commit created via the API.
 *
 * Fetches the branch from `origin`, moves `HEAD` to the commit with a mixed
 * reset, and creates the tags locally: annotated tags are fetched from
 * `origin`, so that the local tag objects are the remote ones; lightweight
 * tags are created on the commit. Existing local tags are kept. For a new branch, the checkout first
 * switches to a local branch of that name at its current commit. Files in the
 * working tree are never changed. Skips if the working directory is not a Git
 * repository or if its `HEAD` is not the parent of the commit.
 *
 * @param params - The sync parameters.
 * @param params.workingDirectory - The local working directory.
 * @param params.branch - The branch the commit was created on.
 * @param params.parentOid - The object ID of the parent of the commit.
 * @param params.commitOid - The object ID of the created commit.
 * @param params.tags - The tags created on the commit.
 * @param params.tagType - The type of the tags.
 * @param params.switchBranch - Whether to switch to the branch first, because it was created.
 * @returns `true` if the checkout was updated.
 */
export async function syncLocal(params: {
  workingDirectory: string;
  branch: string;
  parentOid: string;
  commitOid: string;
  tags: string[];
  tagType: TagType;
  switchBranch?: boolean;
}): Promise<boolean> {
  const { workingDirectory, branch, parentOid, commitOid, tags, tagType } = params;

  const root = await findGitRepositoryRoot(workingDirectory);
  if (!root) {
    info('Skipping sync: the working directory is not a Git repository.');
    return false;
  }

  if ((await getHeadOid(root)) !== parentOid) {
    info('Skipping sync: the local HEAD is not the parent of the new commit.');
    return false;
  }

  try {
    await git(['fetch', '--no-tags', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`], { cwd: root });
    if (!(await gitSucceeds(['cat-file', '-e', commitOid], { cwd: root }))) {
      throw new Error(`commit ${commitOid} not found after fetching ${branch}`);
    }
    if (params.switchBranch) {
      // HEAD is the parent of the commit, so switching changes no files.
      await git(['switch', '--quiet', `--force-create=${branch}`], { cwd: root });
    }
    await git(['reset', '--mixed', '--quiet', commitOid], { cwd: root });
    const missingTags: string[] = [];
    for (const tag of tags) {
      if (!(await gitSucceeds(['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`], { cwd: root }))) {
        missingTags.push(tag);
      }
    }
    if (tagType === 'annotated' && missingTags.length > 0) {
      await git(['fetch', '--no-tags', 'origin', ...missingTags.map(tag => `refs/tags/${tag}:refs/tags/${tag}`)], {
        cwd: root,
      });
    } else {
      for (const tag of missingTags) {
        await git(['tag', '--end-of-options', tag, commitOid], { cwd: root });
      }
    }
  } catch (error) {
    warning(`Failed to sync the local checkout: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  }

  info(`Synced local checkout to ${commitOid}.`);
  return true;
}

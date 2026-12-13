import { rm } from 'node:fs/promises';

import { info, setOutput } from '@actions/core';
import { createOctokit } from '@simbo/github-actions-octokit';
import { readTag } from '@simbo/github-tags';
import { plural } from '@simbo/plural';

import { parseActionInputs } from './action-inputs.js';
import { downloadAsset, readChecksums, verifyFile } from './download.js';
import { getReleaseByTag, listReleaseAssets } from './github-api.js';
import {
  byName,
  checkRelease,
  describeRelease,
  findChecksumsAsset,
  noReleaseError,
  selectAssets,
} from './release-checks.js';
import { readTriggeringReleaseId } from './release-event.js';
import { writeSummary } from './summary.js';
import { prepareDirectory } from './target-directory.js';
import type { ParsedActionInputs, Release, ReleaseAsset, VerifiedFile } from './verify-release-assets.types.js';

/**
 * Downloads and verifies the checksums file and the selected assets.
 *
 * @param params - The download parameters.
 * @param params.inputs - The action inputs.
 * @param params.directory - The directory, with symbolic links resolved.
 * @param params.selected - The selected assets, sorted by name.
 * @param params.checksumsAsset - The checksums asset, or `undefined` if the check is off.
 * @param params.downloaded - Receives the path of every file once it exists, for the cleanup.
 * @returns The verified selected assets, and the verified checksums file if it was downloaded.
 * @throws {Error} if a download fails, the checksums file is invalid or lacks an asset, or a file does not match.
 */
async function downloadAndVerify(params: {
  inputs: ParsedActionInputs;
  directory: string;
  selected: ReleaseAsset[];
  checksumsAsset: ReleaseAsset | undefined;
  downloaded: string[];
}): Promise<{ files: VerifiedFile[]; checksumsFile: VerifiedFile | undefined }> {
  const { inputs, directory, selected, checksumsAsset, downloaded } = params;
  const release = describeRelease(inputs);
  const download = async (asset: ReleaseAsset): Promise<string> => {
    const path = await downloadAsset(asset, directory, inputs.token, release);
    downloaded.push(path);
    info(`Downloaded ${asset.name} (${asset.size} bytes).`);
    return path;
  };

  let checksums: { name: string; digests: Map<string, string> } | undefined;
  let checksumsFile: VerifiedFile | undefined;
  if (checksumsAsset) {
    const path = await download(checksumsAsset);
    checksumsFile = await verifyFile(path, checksumsAsset, { name: checksumsAsset.name, digests: new Map() });
    checksums = { name: checksumsAsset.name, digests: await readChecksums(path, checksumsAsset.name, release) };
    const unlisted = selected.find(({ name }) => name !== checksumsAsset.name && !checksums?.digests.has(name));
    if (unlisted) {
      throw new Error(`${checksumsAsset.name} of the release of ${release} lists no checksum for "${unlisted.name}".`);
    }
  }

  const files: VerifiedFile[] = [];
  for (const asset of selected) {
    if (asset === checksumsAsset && checksumsFile) {
      files.push(checksumsFile);
      continue;
    }
    const file = await verifyFile(await download(asset), asset, checksums);
    files.push(file);
    info(`Verified ${asset.name}: sha256 ${file.sha256}`);
  }
  return { files, checksumsFile };
}

/**
 * Gets the labels of the release for the job summary.
 *
 * @param release - The release.
 * @param checksumsAsset - The checksums asset, or `undefined` if the check is off.
 * @returns For example `immutable` and `checksums from SHA256SUMS`.
 */
function getLabels(release: Release, checksumsAsset: ReleaseAsset | undefined): string[] {
  return [
    ...(release.prerelease ? ['prerelease'] : []),
    ...(release.immutable === true ? ['immutable'] : []),
    checksumsAsset ? `checksums from ${checksumsAsset.name}` : 'no checksums file',
  ];
}

/**
 * Main entry point for the verify-release-assets action.
 *
 * Reads the published release of a tag, checks it against the inputs,
 * downloads the selected assets, and verifies them against the digests of the
 * GitHub API and the checksums file of the release.
 *
 * @throws {Error} if an input is invalid, the release does not match, an asset
 * is missing, a download fails, or a file does not match its digest.
 */
export async function main(): Promise<void> {
  const parsed = parseActionInputs();
  // Without an explicit ID, a run of a release event is bound to the release that triggered it.
  const inputs = { ...parsed, expectedReleaseId: parsed.expectedReleaseId ?? (await readTriggeringReleaseId(parsed)) };
  const { repository, tag } = inputs;
  const octokit = createOctokit(inputs.token);

  const release = await getReleaseByTag(octokit, repository, tag);
  if (!release) {
    throw noReleaseError(inputs);
  }
  checkRelease(release, inputs);
  const assets = await listReleaseAssets(octokit, repository, release.id);
  const selected = selectAssets(assets, inputs);
  const checksumsAsset = findChecksumsAsset(assets, inputs);
  const tagInfo = await readTag(octokit, repository, tag);
  if (!tagInfo) {
    throw new Error(`The tag ${describeRelease(inputs)} of the release does not exist.`);
  }

  const directory = await prepareDirectory(inputs.directory);
  const downloaded: string[] = [];
  let result: Awaited<ReturnType<typeof downloadAndVerify>>;
  try {
    result = await downloadAndVerify({ inputs, directory: directory.path, selected, checksumsAsset, downloaded });
  } catch (error) {
    // No unverified file may stay for a later step that runs after the failure.
    await (directory.created
      ? rm(directory.created, { recursive: true, force: true })
      : Promise.all(downloaded.map(async path => rm(path, { force: true }))));
    throw error;
  }

  const immutable = release.immutable === true;
  setOutput('release-id', String(release.id));
  setOutput('tag', tag);
  setOutput('url', release.html_url);
  setOutput('commit', tagInfo.commit);
  setOutput('immutable', String(immutable));
  setOutput('directory', directory.path);
  setOutput('files', JSON.stringify(result.files));
  info(`Verified ${plural(result.files.length, 'asset')} of ${release.html_url} in ${directory.path}.`);

  await writeSummary({
    name: release.name?.trim() ? release.name : tag,
    tag,
    repository: `${repository.owner}/${repository.repo}`,
    url: release.html_url,
    labels: getLabels(release, checksumsAsset),
    files:
      result.checksumsFile && !result.files.includes(result.checksumsFile)
        ? [result.checksumsFile, ...result.files].toSorted(byName)
        : result.files,
  });
}

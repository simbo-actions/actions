import { matchesGlob } from 'node:path';
import { env } from 'node:process';

import { truncateList } from '@simbo/github-actions-report';
import { isPlainFileName } from '@simbo/sha256sums';

import { CHECKSUMS_MAX_SIZE, MAX_LISTED_ASSETS } from './verify-release-assets-constants.js';
import type { ParsedActionInputs, Release, ReleaseAsset } from './verify-release-assets.types.js';

/**
 * Compares two items by name in the order of their code units, like
 * `LC_ALL=C sort`, so that the order does not depend on the locale.
 *
 * @param a - The first item.
 * @param a.name - Its name.
 * @param b - The second item.
 * @param b.name - Its name.
 * @returns A negative number, zero, or a positive number.
 */
export function byName(a: { name: string }, b: { name: string }): number {
  if (a.name === b.name) {
    return 0;
  }
  return a.name < b.name ? -1 : 1;
}

/**
 * Describes the release of a tag for messages, such as `"v1.2.3" in owner/repo`.
 *
 * @param inputs - The action inputs.
 * @returns The description.
 */
export function describeRelease(inputs: ParsedActionInputs): string {
  return `"${inputs.tag}" in ${inputs.repository.owner}/${inputs.repository.repo}`;
}

/**
 * Builds the error for a tag without a published release, with a hint if the
 * workflow runs for a branch and the tag is the default `github.ref_name`.
 *
 * @param inputs - The action inputs.
 * @returns The error.
 */
export function noReleaseError(inputs: ParsedActionInputs): Error {
  const branch =
    env.GITHUB_REF_TYPE === 'branch' && env.GITHUB_REF_NAME === inputs.tag
      ? ` The workflow runs for "${inputs.tag}", which is not a tag; pass the tag with the input "tag".`
      : '';
  return new Error(
    `No published release for the tag ${describeRelease(inputs)}. Drafts are not read; check that the release is published and the tag is right.${branch}`,
  );
}

/**
 * Checks a release against the inputs.
 *
 * @param release - The release.
 * @param inputs - The action inputs.
 * @throws {Error} if the release belongs to another tag, is a draft, is a
 * prerelease that is not allowed, has another ID than expected, or is not
 * immutable although required.
 */
export function checkRelease(release: Release, inputs: ParsedActionInputs): void {
  const of = `The release of ${describeRelease(inputs)}`;
  if (release.tag_name !== inputs.tag) {
    throw new Error(`${of} belongs to the tag "${release.tag_name}".`);
  }
  if (release.draft) {
    throw new Error(`${of} is a draft.`);
  }
  if (release.prerelease && !inputs.allowPrerelease) {
    throw new Error(`${of} is a prerelease. Set "allow-prerelease: true" to accept it.`);
  }
  if (inputs.expectedReleaseId !== undefined && release.id !== inputs.expectedReleaseId) {
    throw new Error(
      `${of} has the ID ${release.id}, expected ${inputs.expectedReleaseId}: it was replaced after the workflow started. Run the workflow for the new release.`,
    );
  }
  if (inputs.requireImmutable && release.immutable !== true) {
    throw new Error(
      `${of} is not immutable. Enable immutable releases for the repository, or set "require-immutable: false".`,
    );
  }
}

/**
 * Checks that an asset is complete and has a plain file name, so that it can
 * be downloaded into the directory.
 *
 * @param asset - The asset.
 * @param inputs - The action inputs.
 * @throws {Error} if the asset is not completely uploaded or its name contains a directory.
 */
function assertDownloadable(asset: ReleaseAsset, inputs: ParsedActionInputs): void {
  if (asset.state !== 'uploaded') {
    throw new Error(
      `The asset "${asset.name}" of the release of ${describeRelease(inputs)} is not completely uploaded (state "${asset.state}").`,
    );
  }
  if (!isPlainFileName(asset.name)) {
    throw new Error(`The asset name "${asset.name}" of the release of ${describeRelease(inputs)} is not a file name.`);
  }
}

/**
 * Selects the assets to download by the patterns of the input `assets`.
 *
 * @param assets - All assets of the release.
 * @param inputs - The action inputs.
 * @returns The selected assets, sorted by name.
 * @throws {Error} if the release has no assets, a pattern matches no asset, or
 * a selected asset cannot be downloaded.
 */
export function selectAssets(assets: ReleaseAsset[], inputs: ParsedActionInputs): ReleaseAsset[] {
  if (assets.length === 0) {
    throw new Error(`The release of ${describeRelease(inputs)} has no assets.`);
  }
  const selected = new Set<ReleaseAsset>(inputs.assetPatterns.length === 0 ? assets : []);
  for (const pattern of inputs.assetPatterns) {
    const matches = assets.filter(({ name }) => name === pattern || matchesGlob(name, pattern));
    if (matches.length === 0) {
      const names = truncateList(
        assets.map(({ name }) => name),
        MAX_LISTED_ASSETS,
      );
      throw new Error(`No asset of the release of ${describeRelease(inputs)} matches "${pattern}". Assets: ${names}.`);
    }
    for (const asset of matches) {
      selected.add(asset);
    }
  }
  const sorted = [...selected].toSorted(byName);
  for (const asset of sorted) {
    assertDownloadable(asset, inputs);
  }
  return sorted;
}

/**
 * Finds the checksums file among the assets.
 *
 * @param assets - All assets of the release.
 * @param inputs - The action inputs.
 * @returns The checksums asset, or `undefined` if the check is off.
 * @throws {Error} if the release has no such asset, or it is too large or cannot be downloaded.
 */
export function findChecksumsAsset(assets: ReleaseAsset[], inputs: ParsedActionInputs): ReleaseAsset | undefined {
  if (!inputs.checksumsFile) {
    return undefined;
  }
  const asset = assets.find(({ name }) => name === inputs.checksumsFile);
  if (!asset) {
    throw new Error(
      `The release of ${describeRelease(inputs)} has no asset "${inputs.checksumsFile}". Set "checksums-file" to its checksums file, or to an empty string to skip the check.`,
    );
  }
  assertDownloadable(asset, inputs);
  if (asset.size > CHECKSUMS_MAX_SIZE) {
    throw new Error(
      `The checksums file "${asset.name}" of the release of ${describeRelease(inputs)} has ${asset.size} bytes; at most ${CHECKSUMS_MAX_SIZE} bytes are read.`,
    );
  }
  return asset;
}

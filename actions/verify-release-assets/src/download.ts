import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

import { notice } from '@actions/core';
import { downloadTool } from '@actions/tool-cache';
import { getPathType } from '@simbo/accessible';
import { ChecksumMismatchError, parseSha256Sums, sha256File, Sha256SumsFormatError } from '@simbo/sha256sums';

import { SHA256_DIGEST_PREFIX } from './verify-release-assets-constants.js';
import type { ReleaseAsset, VerifiedFile } from './verify-release-assets.types.js';

/**
 * Downloads an asset through the GitHub API into a directory.
 *
 * The API answers with a redirect to a signed URL on another host;
 * `@actions/http-client` follows it without the token, and `downloadTool()`
 * retries server errors and removes a partial file.
 *
 * @param asset - The asset.
 * @param directory - The directory, with symbolic links resolved.
 * @param token - The token for the GitHub API.
 * @param release - The description of the release for messages.
 * @returns The path of the downloaded file.
 * @throws {Error} if the file exists, or the download fails.
 */
export async function downloadAsset(
  asset: ReleaseAsset,
  directory: string,
  token: string,
  release: string,
): Promise<string> {
  const path = join(directory, asset.name);
  if (await getPathType(path)) {
    throw new Error(
      `Cannot download "${asset.name}": the file ${path} exists. Choose an empty "directory", or leave it empty for a new one.`,
    );
  }
  try {
    return await downloadTool(asset.url, path, `token ${token}`, { accept: 'application/octet-stream' });
  } catch (error) {
    throw new Error(`Cannot download "${asset.name}" of the release of ${release}.`, { cause: error });
  }
}

/**
 * Reads the SHA-256 digest that GitHub lists for an asset.
 *
 * @param asset - The asset.
 * @returns The digest in lowercase, or `undefined` if GitHub lists no SHA-256 digest.
 */
function readApiDigest(asset: ReleaseAsset): string | undefined {
  const digest = asset.digest?.toLowerCase();
  return digest?.startsWith(SHA256_DIGEST_PREFIX) ? digest.slice(SHA256_DIGEST_PREFIX.length) : undefined;
}

/**
 * Describes what is verified of an asset without a SHA-256 digest in the API.
 *
 * @param name - The asset name.
 * @param checksumsName - The name of the checksums file; `undefined` if the check is off.
 * @param listed - Whether the checksums file lists the asset.
 * @returns The notice.
 */
function describeMissingDigest(name: string, checksumsName: string | undefined, listed: boolean): string {
  if (name === checksumsName) {
    return `GitHub lists no SHA-256 digest for the checksums file "${name}"; the checksums file itself is not verified.`;
  }
  return listed && checksumsName
    ? `GitHub lists no SHA-256 digest for "${name}"; it is verified against ${checksumsName} only.`
    : `GitHub lists no SHA-256 digest for "${name}", and no checksums file covers it; only its size is verified.`;
}

/**
 * Verifies a downloaded asset: its size and its SHA-256 digest against the
 * GitHub API and, if given, against the checksums file.
 *
 * @param path - The path of the downloaded file.
 * @param asset - The asset.
 * @param checksums - The digests of the checksums file by file name, and its name (with no digests when the file
 * itself is verified); `undefined` if the check is off.
 * @param checksums.name - The name of the checksums file.
 * @param checksums.digests - The digests by file name.
 * @returns The verified file.
 * @throws {Error} if the size or a digest does not match.
 */
export async function verifyFile(
  path: string,
  asset: ReleaseAsset,
  checksums: { name: string; digests: Map<string, string> } | undefined,
): Promise<VerifiedFile> {
  const { size } = await stat(path);
  if (size !== asset.size) {
    throw new Error(`The download of "${asset.name}" has ${size} bytes, but the release lists ${asset.size} bytes.`);
  }
  const sha256 = await sha256File(path);
  const apiDigest = readApiDigest(asset);
  if (apiDigest !== undefined && apiDigest !== sha256) {
    throw new Error(`The download of "${asset.name}" does not match the digest GitHub lists for the asset.`, {
      cause: new ChecksumMismatchError({ file: asset.name, expected: apiDigest, actual: sha256 }),
    });
  }
  const checksumsName = checksums?.name ?? 'the checksums file';
  const expected = checksums && asset.name !== checksums.name ? checksums.digests.get(asset.name) : undefined;
  if (expected !== undefined && expected !== sha256) {
    throw new Error(`The download of "${asset.name}" does not match ${checksumsName}.`, {
      cause: new ChecksumMismatchError({ file: asset.name, expected, actual: sha256 }),
    });
  }
  if (apiDigest === undefined) {
    notice(describeMissingDigest(asset.name, checksums?.name, expected !== undefined));
  }
  return { name: asset.name, path, size, sha256 };
}

/**
 * Reads a downloaded checksums file.
 *
 * @param path - The path of the file.
 * @param name - The name of the checksums file.
 * @param release - The description of the release for messages.
 * @returns The digests by file name.
 * @throws {Error} if a line is malformed, a name repeats, or a name contains a directory.
 */
export async function readChecksums(path: string, name: string, release: string): Promise<Map<string, string>> {
  const content = await readFile(path, 'utf8');
  try {
    return new Map(parseSha256Sums(content, { plainFileNames: true }).map(({ file, digest }) => [file, digest]));
  } catch (error) {
    if (error instanceof Sha256SumsFormatError) {
      throw new Error(`Invalid ${name} of the release of ${release}: ${error.message}`, { cause: error });
    }
    throw error;
  }
}

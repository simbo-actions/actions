import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { notice } from '@actions/core';
import { downloadTool } from '@actions/tool-cache';
import { ChecksumMismatchError, Sha256SumsFormatError } from '@simbo/sha256sums';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadAsset, readChecksums, verifyFile } from './download.js';
import type { ReleaseAsset } from './verify-release-assets.types.js';

vi.mock('@actions/core', () => ({ notice: vi.fn() }));
vi.mock('@actions/tool-cache', () => ({ downloadTool: vi.fn() }));

const content = 'content of a.tgz\n';
const digest = createHash('sha256').update(content).digest('hex');
const other = '0'.repeat(64);
const asset: ReleaseAsset = {
  id: 1,
  name: 'a.tgz',
  size: Buffer.byteLength(content),
  digest: `sha256:${digest}`,
  state: 'uploaded',
  url: 'https://api.github.com/repos/owner/repo/releases/assets/1',
};

/**
 * Waits for a promise that must reject.
 *
 * @param promise - The promise.
 * @returns The rejection reason.
 */
async function rejection(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error as Error;
  }
  throw new Error('Expected a rejection.');
}

describe('download', () => {
  let directory: string;
  let path: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    directory = await mkdtemp(join(tmpdir(), 'verify-release-assets-test-'));
    path = join(directory, 'a.tgz');
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  describe('downloadAsset', () => {
    it('downloads through the API with the token and the binary accept header', async () => {
      vi.mocked(downloadTool).mockResolvedValue(path);
      expect(await downloadAsset(asset, directory, 'secret', '"v1" in o/r')).toBe(path);
      expect(downloadTool).toHaveBeenCalledWith(asset.url, path, 'token secret', {
        accept: 'application/octet-stream',
      });
    });

    it('refuses to overwrite a file', async () => {
      await writeFile(path, 'old');
      await expect(downloadAsset(asset, directory, 'secret', '"v1" in o/r')).rejects.toThrow(
        `Cannot download "a.tgz": the file ${path} exists. Choose an empty "directory", or leave it empty for a new one.`,
      );
      expect(downloadTool).not.toHaveBeenCalled();
    });

    it('passes on a failed download as cause', async () => {
      const cause = new Error('Unexpected HTTP response: 404');
      vi.mocked(downloadTool).mockRejectedValue(cause);
      await expect(downloadAsset(asset, directory, 'secret', '"v1" in o/r')).rejects.toMatchObject({
        message: 'Cannot download "a.tgz" of the release of "v1" in o/r.',
        cause,
      });
    });
  });

  describe('verifyFile', () => {
    const checksums = { name: 'SHA256SUMS', digests: new Map([['a.tgz', digest]]) };

    beforeEach(async () => {
      await writeFile(path, content);
    });

    it('verifies size and digests', async () => {
      expect(await verifyFile(path, asset, checksums)).toEqual({
        name: 'a.tgz',
        path,
        size: asset.size,
        sha256: digest,
      });
      expect(notice).not.toHaveBeenCalled();
    });

    it('accepts an upper-case API digest', async () => {
      await expect(
        verifyFile(path, { ...asset, digest: `SHA256:${digest.toUpperCase()}` }, undefined),
      ).resolves.toBeDefined();
    });

    it('rejects another size', async () => {
      await expect(verifyFile(path, { ...asset, size: 1 }, checksums)).rejects.toThrow(
        `The download of "a.tgz" has ${asset.size} bytes, but the release lists 1 bytes.`,
      );
    });

    it('rejects another API digest', async () => {
      const error = await rejection(verifyFile(path, { ...asset, digest: `sha256:${other}` }, checksums));
      expect(error).toMatchObject({
        message: 'The download of "a.tgz" does not match the digest GitHub lists for the asset.',
      });
      expect(error.cause).toBeInstanceOf(ChecksumMismatchError);
      expect(error.cause).toMatchObject({ expected: other, actual: digest });
    });

    it('rejects another checksum', async () => {
      const error = await rejection(verifyFile(path, asset, { ...checksums, digests: new Map([['a.tgz', other]]) }));
      expect(error).toMatchObject({ message: 'The download of "a.tgz" does not match SHA256SUMS.' });
      expect(error.cause).toMatchObject({ file: 'a.tgz', expected: other, actual: digest });
    });

    it('verifies against the checksums file only without an API digest', async () => {
      await verifyFile(path, { ...asset, digest: null }, checksums);
      expect(notice).toHaveBeenCalledWith(
        'GitHub lists no SHA-256 digest for "a.tgz"; it is verified against SHA256SUMS only.',
      );
    });

    it('ignores a digest of another algorithm', async () => {
      await verifyFile(path, { ...asset, digest: 'sha512:abc' }, checksums);
      expect(notice).toHaveBeenCalledTimes(1);
    });

    it('verifies only the size without any digest', async () => {
      await verifyFile(path, { ...asset, digest: undefined }, undefined);
      expect(notice).toHaveBeenCalledWith(
        'GitHub lists no SHA-256 digest for "a.tgz", and no checksums file covers it; only its size is verified.',
      );
    });

    it('names the checksums file itself without an API digest', async () => {
      await verifyFile(
        path,
        { ...asset, name: 'SHA256SUMS', digest: null },
        { name: 'SHA256SUMS', digests: new Map() },
      );
      expect(notice).toHaveBeenCalledWith(
        'GitHub lists no SHA-256 digest for the checksums file "SHA256SUMS"; the checksums file itself is not verified.',
      );
    });

    it('does not check the checksums file against itself', async () => {
      const self = { ...asset, name: 'SHA256SUMS' };
      await expect(
        verifyFile(path, self, { ...checksums, digests: new Map([['SHA256SUMS', other]]) }),
      ).resolves.toBeDefined();
    });
  });

  describe('readChecksums', () => {
    it('reads the digests by file name', async () => {
      await writeFile(path, `${digest}  a.tgz\r\n${other.toUpperCase()} *b.tgz\n`);
      expect(await readChecksums(path, 'SHA256SUMS', '"v1" in o/r')).toEqual(
        new Map([
          ['a.tgz', digest],
          ['b.tgz', other],
        ]),
      );
    });

    it('names the release and the line of a format error', async () => {
      await writeFile(path, `${digest}  a.tgz\n${digest}  dist/b.tgz\n`);
      const error = await rejection(readChecksums(path, 'SHA256SUMS', '"v1" in o/r'));
      expect(error.message).toMatch(/^Invalid SHA256SUMS of the release of "v1" in o\/r: /);
      expect(error.cause).toBeInstanceOf(Sha256SumsFormatError);
      expect(error.cause).toMatchObject({ line: 2 });
    });

    it('passes on a read error', async () => {
      await expect(readChecksums(join(directory, 'missing'), 'SHA256SUMS', '"v1" in o/r')).rejects.toThrow('ENOENT');
    });
  });
});

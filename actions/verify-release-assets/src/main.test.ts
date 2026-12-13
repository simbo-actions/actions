import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { setOutput } from '@actions/core';
import { downloadTool } from '@actions/tool-cache';
import { readTag } from '@simbo/github-tags';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';
import { getReleaseByTag, listReleaseAssets } from './github-api.js';
import { main } from './main.js';
import { readTriggeringReleaseId } from './release-event.js';
import { writeSummary } from './summary.js';
import type { ParsedActionInputs, Release, ReleaseAsset } from './verify-release-assets.types.js';

vi.mock('@actions/core', () => ({ info: vi.fn(), notice: vi.fn(), setOutput: vi.fn() }));
vi.mock('@actions/tool-cache', () => ({ downloadTool: vi.fn() }));
vi.mock('@simbo/github-actions-octokit', () => ({ createOctokit: vi.fn(() => ({})) }));
vi.mock('@simbo/github-tags', () => ({ readTag: vi.fn() }));
vi.mock('./action-inputs.js', () => ({ parseActionInputs: vi.fn() }));
vi.mock('./github-api.js', () => ({ getReleaseByTag: vi.fn(), listReleaseAssets: vi.fn() }));
vi.mock('./summary.js', () => ({ writeSummary: vi.fn() }));
vi.mock('./release-event.js', () => ({ readTriggeringReleaseId: vi.fn() }));

/**
 * Computes the SHA-256 digest of a text.
 *
 * @param text - The text.
 * @returns The digest in hexadecimal.
 */
function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

const contents: Record<string, string> = {
  'a.tgz': 'archive a\n',
  'b.zip': 'archive b\n',
};
contents.SHA256SUMS = `${sha256(contents['a.tgz'])}  a.tgz\n${sha256(contents['b.zip'])}  b.zip\n`;

/**
 * Creates a release asset for one of the contents.
 *
 * @param name - The asset name.
 * @param id - The asset ID.
 * @returns The asset.
 */
function asset(name: string, id: number): ReleaseAsset {
  return {
    id,
    name,
    size: Buffer.byteLength(contents[name]),
    digest: `sha256:${sha256(contents[name])}`,
    state: 'uploaded',
    url: `https://api/assets/${id}`,
  };
}

const assets = [asset('a.tgz', 1), asset('b.zip', 2), asset('SHA256SUMS', 3)];
const release: Release = {
  id: 111,
  tag_name: 'v1.2.3',
  name: 'Release 1.2.3',
  draft: false,
  prerelease: false,
  immutable: true,
  html_url: 'https://release',
};

/**
 * Reads the outputs set by the action.
 *
 * @returns The outputs by name.
 */
function outputs(): Record<string, string> {
  return Object.fromEntries(vi.mocked(setOutput).mock.calls as [string, string][]);
}

describe('main', () => {
  let root: string;
  let temporary: string;
  let inputs: ParsedActionInputs;

  beforeEach(async () => {
    vi.clearAllMocks();
    root = await realpath(await mkdtemp(`${tmpdir()}/verify-release-assets-test-`));
    temporary = join(root, 'temp');
    await mkdir(temporary);
    await mkdir(join(root, 'workspace'));
    vi.stubEnv('RUNNER_TEMP', temporary);
    vi.stubEnv('GITHUB_WORKSPACE', join(root, 'workspace'));
    inputs = {
      token: 'token',
      repository: { owner: 'owner', repo: 'repo' },
      tag: 'v1.2.3',
      assetPatterns: [],
      directory: '',
      checksumsFile: 'SHA256SUMS',
      allowPrerelease: false,
      expectedReleaseId: 111,
      requireImmutable: true,
    };
    vi.mocked(parseActionInputs).mockImplementation(() => inputs);
    vi.mocked(getReleaseByTag).mockResolvedValue(release);
    vi.mocked(listReleaseAssets).mockResolvedValue(assets);
    vi.mocked(readTag).mockResolvedValue({ name: 'v1.2.3', commit: 'abc123', annotated: false });
    vi.mocked(downloadTool).mockImplementation(async (url, dest) => {
      const { name } = assets.find(item => item.url === url) ?? assets[0];
      await writeFile(dest as string, contents[name]);
      return dest as string;
    });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(root, { recursive: true, force: true });
  });

  it('downloads and verifies all assets', async () => {
    await main();

    const { directory, files, ...rest } = outputs();
    expect(rest).toEqual({
      'release-id': '111',
      tag: 'v1.2.3',
      url: 'https://release',
      commit: 'abc123',
      immutable: 'true',
    });
    expect(directory.startsWith(join(temporary, 'verify-release-assets-'))).toBe(true);
    expect(JSON.parse(files)).toEqual(
      ['SHA256SUMS', 'a.tgz', 'b.zip'].map(name => ({
        name,
        path: join(directory, name),
        size: Buffer.byteLength(contents[name]),
        sha256: sha256(contents[name]),
      })),
    );
    // The checksums file is downloaded once.
    expect(downloadTool).toHaveBeenCalledTimes(3);
    expect(writeSummary).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Release 1.2.3',
        repository: 'owner/repo',
        labels: ['immutable', 'checksums from SHA256SUMS'],
      }),
    );
  });

  it('downloads the checksums file also if it is not selected', async () => {
    inputs.assetPatterns = ['*.tgz'];
    await main();

    const { directory, files } = outputs();
    expect(JSON.parse(files)).toEqual([expect.objectContaining({ name: 'a.tgz' })]);
    expect(new Set(await readdir(directory))).toEqual(new Set(['SHA256SUMS', 'a.tgz']));
    expect(vi.mocked(writeSummary).mock.calls[0][0].files.map(({ name }) => name)).toEqual(['SHA256SUMS', 'a.tgz']);
  });

  it('works without checksums file, for a mutable prerelease, and without a release title', async () => {
    inputs = { ...inputs, checksumsFile: '', allowPrerelease: true, requireImmutable: false };
    vi.mocked(getReleaseByTag).mockResolvedValue({ ...release, name: null, prerelease: true, immutable: false });
    await main();

    expect(outputs().immutable).toBe('false');
    expect(writeSummary).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'v1.2.3', labels: ['prerelease', 'no checksums file'] }),
    );
  });

  it('binds a run without an expected ID to the triggering release', async () => {
    inputs.expectedReleaseId = undefined;
    vi.mocked(readTriggeringReleaseId).mockResolvedValue(222);
    await expect(main()).rejects.toThrow('has the ID 111, expected 222');
    expect(readTriggeringReleaseId).toHaveBeenCalledWith(inputs);
  });

  it('prefers an explicit expected ID over the triggering release', async () => {
    vi.mocked(readTriggeringReleaseId).mockResolvedValue(222);
    await main();
    expect(readTriggeringReleaseId).not.toHaveBeenCalled();
  });

  it('falls back to the tag for a release without title', async () => {
    vi.mocked(getReleaseByTag).mockResolvedValue({ ...release, name: ' ' });
    await main();
    expect(writeSummary).toHaveBeenCalledWith(expect.objectContaining({ name: 'v1.2.3' }));
  });

  it('fails for a tag without published release', async () => {
    vi.mocked(getReleaseByTag).mockResolvedValue(undefined);
    await expect(main()).rejects.toThrow('No published release for the tag "v1.2.3" in owner/repo.');
    expect(downloadTool).not.toHaveBeenCalled();
  });

  it('fails if the tag of the release is missing', async () => {
    vi.mocked(readTag).mockResolvedValue(undefined);
    await expect(main()).rejects.toThrow('The tag "v1.2.3" in owner/repo of the release does not exist.');
  });

  it('fails before downloading assets if the checksums file lacks one', async () => {
    contents.SHA256SUMS = `${sha256(contents['a.tgz'])}  a.tgz\n`;
    const checksums = asset('SHA256SUMS', 3);
    vi.mocked(listReleaseAssets).mockResolvedValue([assets[0], assets[1], checksums]);
    try {
      await expect(main()).rejects.toThrow(
        'SHA256SUMS of the release of "v1.2.3" in owner/repo lists no checksum for "b.zip".',
      );
      expect(downloadTool).toHaveBeenCalledTimes(1);
    } finally {
      contents.SHA256SUMS = `${sha256(contents['a.tgz'])}  a.tgz\n${sha256(contents['b.zip'])}  b.zip\n`;
    }
  });

  it('removes a created directory after a failure', async () => {
    vi.mocked(listReleaseAssets).mockResolvedValue([{ ...assets[0], size: 1 }, assets[1], assets[2]]);
    await expect(main()).rejects.toThrow('The download of "a.tgz" has');
    expect(await readdir(temporary)).toEqual([]);
    expect(setOutput).not.toHaveBeenCalled();
  });

  it('removes only the downloaded files from an existing directory after a failure', async () => {
    const directory = join(root, 'workspace', 'out');
    await mkdir(directory);
    await writeFile(join(directory, 'keep.txt'), 'keep');
    inputs.directory = directory;
    vi.mocked(listReleaseAssets).mockResolvedValue([assets[0], { ...assets[1], size: 1 }, assets[2]]);

    await expect(main()).rejects.toThrow('The download of "b.zip" has');
    expect(await readdir(directory)).toEqual(['keep.txt']);
  });
});

import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readChangelog } from './read-changelog.js';

vi.mock('node:fs/promises', async importOriginal => {
  const original = await importOriginal<typeof import('node:fs/promises')>();
  return { ...original, readFile: vi.fn(original.readFile) };
});

describe('readChangelog', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'read-changelog-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('reads the file as UTF-8', async () => {
    const file = join(directory, 'CHANGELOG.md');
    await writeFile(file, '## 1.2.3\n\n- Ümlaut and emoji 🎉\n');
    await expect(readChangelog(file)).resolves.toBe('## 1.2.3\n\n- Ümlaut and emoji 🎉\n');
  });

  it('removes a byte order mark', async () => {
    const file = join(directory, 'CHANGELOG.md');
    await writeFile(file, `${String.fromCodePoint(0xfe_ff)}## 1.2.3\n`);
    await expect(readChangelog(file)).resolves.toBe('## 1.2.3\n');
  });

  it('fails if the file does not exist', async () => {
    const file = join(directory, 'missing.md');
    await expect(readChangelog(file)).rejects.toThrow(`Cannot read "file": ${file} does not exist or is not a file.`);
  });

  it('fails if the path is a directory', async () => {
    await expect(readChangelog(directory)).rejects.toThrow(
      `Cannot read "file": ${directory} does not exist or is not a file.`,
    );
  });

  it('fails if the path is below a file', async () => {
    const file = join(directory, 'CHANGELOG.md');
    await writeFile(file, '## 1.2.3\n');
    const path = join(file, 'CHANGELOG.md');
    await expect(readChangelog(path)).rejects.toThrow(`Cannot read "file": ${path} does not exist or is not a file.`);
  });

  it.each([
    ['without permission', Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' })],
    ['for another reason', new Error('Unexpected')],
  ])('fails if the file cannot be read %s, with the cause', async (_, cause) => {
    vi.mocked(readFile).mockRejectedValueOnce(cause);
    const file = join(directory, 'CHANGELOG.md');
    let thrown: Error | undefined;
    try {
      await readChangelog(file);
    } catch (error) {
      thrown = error as Error;
    }
    expect(thrown?.message).toBe(`Cannot read "file": ${file}.`);
    expect(thrown?.cause).toBe(cause);
  });

  it('fails if the file is not valid UTF-8', async () => {
    const file = join(directory, 'CHANGELOG.md');
    await writeFile(file, Buffer.from([0x23, 0x23, 0x20, 0xff, 0xfe, 0x0a]));
    await expect(readChangelog(file)).rejects.toThrow(`Cannot read "file": ${file} is not valid UTF-8.`);
  });
});

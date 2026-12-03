import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readChangelog } from './read-changelog.js';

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

  it('fails if the file cannot be read', async () => {
    const file = join(directory, 'CHANGELOG.md');
    await writeFile(file, '## 1.2.3\n');
    await chmod(file, 0o000);
    let thrown: Error | undefined;
    try {
      await readChangelog(file);
    } catch (error) {
      thrown = error as Error;
    }
    expect(thrown?.message).toBe(`Cannot read "file": ${file}.`);
    expect(thrown?.cause).toBeInstanceOf(Error);
  });

  it('fails if the file is not valid UTF-8', async () => {
    const file = join(directory, 'CHANGELOG.md');
    await writeFile(file, Buffer.from([0x23, 0x23, 0x20, 0xff, 0xfe, 0x0a]));
    await expect(readChangelog(file)).rejects.toThrow(`Cannot read "file": ${file} is not valid UTF-8.`);
  });
});

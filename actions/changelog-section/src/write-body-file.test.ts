import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { writeBodyFile } from './write-body-file.js';

describe('writeBodyFile', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'write-body-file-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('writes the body with a final newline to a new directory', async () => {
    const path = await writeBodyFile('- One.\n\n- Two.', directory);
    expect(basename(path)).toBe('release-notes.md');
    expect(dirname(dirname(path))).toBe(directory);
    expect(basename(dirname(path))).toMatch(/^changelog-section-/);
    await expect(readFile(path, 'utf8')).resolves.toBe('- One.\n\n- Two.\n');
  });

  it('writes every body to its own file', async () => {
    const first = await writeBodyFile('first', directory);
    const second = await writeBodyFile('second', directory);
    expect(first).not.toBe(second);
    await expect(readFile(first, 'utf8')).resolves.toBe('first\n');
    await expect(readFile(second, 'utf8')).resolves.toBe('second\n');
  });

  it.each([undefined, ''])('uses the temporary directory of the system for %j', async temporaryDirectory => {
    const path = await writeBodyFile('body', temporaryDirectory);
    try {
      expect(dirname(dirname(path))).toBe(tmpdir());
    } finally {
      await rm(dirname(path), { recursive: true, force: true });
    }
  });
});

import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { findChangesetsRoot } from './changesets-root.js';

let root: string;

beforeAll(async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'changesets-root-'));
  root = await realpath(temporary);
  await mkdir(join(root, 'repo', '.changeset'), { recursive: true });
  await mkdir(join(root, 'repo', 'packages', 'a'), { recursive: true });
  await mkdir(join(root, 'other'), { recursive: true });
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('findChangesetsRoot', () => {
  it('finds the directory itself', async () => {
    expect(await findChangesetsRoot(join(root, 'repo'))).toBe(join(root, 'repo'));
  });

  it('finds a parent directory', async () => {
    expect(await findChangesetsRoot(join(root, 'repo', 'packages', 'a'))).toBe(join(root, 'repo'));
  });

  it('falls back to the directory without a parent with ".changeset/"', async () => {
    expect(await findChangesetsRoot(join(root, 'other'))).toBe(join(root, 'other'));
  });
});

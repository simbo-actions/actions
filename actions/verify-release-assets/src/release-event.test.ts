import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readTriggeringReleaseId } from './release-event.js';
import type { ParsedActionInputs } from './verify-release-assets.types.js';

const inputs: ParsedActionInputs = {
  token: 'token',
  repository: { owner: 'owner', repo: 'repo' },
  tag: 'v1.2.3',
  assetPatterns: [],
  directory: '',
  checksumsFile: 'SHA256SUMS',
  allowPrerelease: false,
  expectedReleaseId: undefined,
  requireImmutable: false,
};

describe('readTriggeringReleaseId', () => {
  let directory: string;

  /**
   * Writes the event payload and sets the event variables of the runner.
   *
   * @param release - The release of the payload.
   * @param name - The event name.
   */
  async function setEvent(release: unknown, name = 'release'): Promise<void> {
    const path = join(directory, 'event.json');
    await writeFile(path, JSON.stringify({ action: 'published', release }));
    vi.stubEnv('GITHUB_EVENT_PATH', path);
    vi.stubEnv('GITHUB_EVENT_NAME', name);
  }

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'verify-release-assets-test-'));
    vi.stubEnv('GITHUB_REPOSITORY', 'Owner/Repo');
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  });

  it('reads the ID of the triggering release of the same repository and tag', async () => {
    await setEvent({ id: 111, tag_name: 'v1.2.3' });
    expect(await readTriggeringReleaseId(inputs)).toBe(111);
  });

  it('ignores another event', async () => {
    await setEvent({ id: 111, tag_name: 'v1.2.3' }, 'workflow_dispatch');
    expect(await readTriggeringReleaseId(inputs)).toBeUndefined();
  });

  it('ignores another repository', async () => {
    await setEvent({ id: 111, tag_name: 'v1.2.3' });
    expect(await readTriggeringReleaseId({ ...inputs, repository: { owner: 'other', repo: 'repo' } })).toBeUndefined();
  });

  it('ignores another tag', async () => {
    await setEvent({ id: 111, tag_name: 'v1.2.4' });
    expect(await readTriggeringReleaseId(inputs)).toBeUndefined();
  });

  it('ignores a payload without release ID', async () => {
    await setEvent({ id: '111', tag_name: 'v1.2.3' });
    expect(await readTriggeringReleaseId(inputs)).toBeUndefined();
  });
});

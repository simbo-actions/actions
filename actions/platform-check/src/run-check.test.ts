import { resolve } from 'node:path';

import { loadConfig, platformCheck, resolveRoot, type PlatformCheckResult } from '@simbo/platform-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { findRoot, runCheck } from './run-check.js';

vi.mock('@simbo/platform-check', () => ({ loadConfig: vi.fn(), platformCheck: vi.fn(), resolveRoot: vi.fn() }));

const result = { date: '2026-12-02', findings: [] } as unknown as PlatformCheckResult;
const config = { maxDataAge: 30 };

describe('findRoot', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the root of the platform check', async () => {
    vi.mocked(resolveRoot).mockResolvedValue({ path: '/repo', monorepo: true });

    expect(await findRoot('/repo/packages/app')).toBe('/repo');
    expect(resolveRoot).toHaveBeenCalledWith({ workingDir: '/repo/packages/app' });
  });

  it('falls back to the directory itself', async () => {
    vi.mocked(resolveRoot).mockResolvedValue(undefined);

    expect(await findRoot('/somewhere')).toBe('/somewhere');
  });
});

describe('runCheck', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(resolveRoot).mockResolvedValue({ path: '/repo', monorepo: true });
    vi.mocked(loadConfig).mockResolvedValue({ config, path: './platform-check.config.yml' } as Awaited<
      ReturnType<typeof loadConfig>
    >);
    vi.mocked(platformCheck).mockResolvedValue(result);
  });

  it('loads the configuration from the root and checks from there', async () => {
    expect(await runCheck('packages/app', '')).toEqual({
      root: '/repo',
      configPath: './platform-check.config.yml',
      result,
    });
    expect(resolveRoot).toHaveBeenCalledWith({ workingDir: resolve('packages/app') });
    expect(loadConfig).toHaveBeenCalledWith({ cwd: '/repo', file: undefined });
    expect(platformCheck).toHaveBeenCalledWith({ ...config, workingDir: '/repo', dependencies: 'repository' });
  });

  it('loads a given configuration file', async () => {
    await runCheck('.', 'checks/platform.yml');

    expect(loadConfig).toHaveBeenCalledWith({ cwd: '/repo', file: 'checks/platform.yml' });
  });

  it('passes on errors of the configuration', async () => {
    vi.mocked(loadConfig).mockRejectedValue(new Error('Failed to parse the config file'));

    await expect(runCheck('.', '')).rejects.toThrow('Failed to parse the config file');
    expect(platformCheck).not.toHaveBeenCalled();
  });
});

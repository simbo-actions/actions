import { readPackageJson } from '@simbo/package-json';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readVersion } from './read-version.js';

vi.mock('@simbo/package-json', () => ({ readPackageJson: vi.fn() }));

/**
 * Builds an error of readPackageJson() with an error of the file system as its cause.
 *
 * @param code - The code of the file system error.
 * @returns The error.
 */
function readError(code: string): Error {
  return new Error('Failed to read package.json', { cause: Object.assign(new Error(code), { code }) });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('readVersion', () => {
  it('reads the version', async () => {
    vi.mocked(readPackageJson).mockResolvedValue({ version: '1.2.3' });
    expect(await readVersion('packages/a')).toBe('1.2.3');
  });

  it.each(['ENOENT', 'ENOTDIR'])('returns undefined for a missing package.json (%s)', async code => {
    vi.mocked(readPackageJson).mockRejectedValue(readError(code));
    expect(await readVersion('packages/a')).toBeUndefined();
  });

  it('throws other errors', async () => {
    vi.mocked(readPackageJson).mockRejectedValue(readError('EACCES'));
    await expect(readVersion('packages/a')).rejects.toThrow('Failed to read package.json');
    vi.mocked(readPackageJson).mockRejectedValue('not an error');
    await expect(readVersion('packages/a')).rejects.toBe('not an error');
  });
});

import { installTool } from '@simbo/github-actions-tool-install';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { installGitleaks } from './install-gitleaks.js';

vi.mock('@simbo/github-actions-tool-install', async importOriginal => ({
  ...(await importOriginal<typeof import('@simbo/github-actions-tool-install')>()),
  installTool: vi.fn(),
}));
vi.mock('./gitleaks-scan-constants.js', () => ({
  GITLEAKS_VERSION: '1.2.3',
  GITLEAKS_CHECKSUMS: { linux_x64: 'a'.repeat(64), linux_arm64: 'b'.repeat(64) },
}));

describe('installGitleaks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(installTool).mockResolvedValue('/cache/gitleaks/1.2.3/x64/gitleaks');
  });

  it('installs the pinned release of the platform with its checksum', async () => {
    expect(await installGitleaks('linux', 'x64')).toBe('/cache/gitleaks/1.2.3/x64/gitleaks');
    expect(installTool).toHaveBeenCalledWith({
      name: 'gitleaks',
      version: '1.2.3',
      url: 'https://github.com/gitleaks/gitleaks/releases/download/v1.2.3/gitleaks_1.2.3_linux_x64.tar.gz',
      sha256: 'a'.repeat(64),
      archive: 'tar.gz',
      arch: 'x64',
    });
  });

  it('selects the archive of an arm64 runner', async () => {
    await installGitleaks('linux', 'arm64');
    expect(installTool).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://github.com/gitleaks/gitleaks/releases/download/v1.2.3/gitleaks_1.2.3_linux_arm64.tar.gz',
        sha256: 'b'.repeat(64),
        arch: 'arm64',
      }),
    );
  });

  it('fails for an unsupported platform before downloading', async () => {
    await expect(installGitleaks('win32', 'x64')).rejects.toThrow(
      'Unsupported platform win32_x64 (supported: linux_x64, linux_arm64).',
    );
    expect(installTool).not.toHaveBeenCalled();
  });
});

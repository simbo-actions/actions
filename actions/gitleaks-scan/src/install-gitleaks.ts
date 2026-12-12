import { installTool, selectPlatform } from '@simbo/github-actions-tool-install';

import { GITLEAKS_CHECKSUMS, GITLEAKS_VERSION } from './gitleaks-scan-constants.js';

/**
 * Downloads the pinned Gitleaks release, verifies its checksum, and adds it
 * to the tool cache.
 *
 * The archive is downloaded and verified on every run, so a tool cache that
 * outlives a job (on self-hosted runners) is never trusted blindly.
 *
 * @param platform - The operating system, like `process.platform`.
 * @param arch - The CPU architecture, like `process.arch`.
 * @returns The path of the Gitleaks binary.
 * @throws {Error} if the platform is not supported or the checksum does not match.
 */
export async function installGitleaks(platform: string, arch: string): Promise<string> {
  const { key, value: sha256 } = selectPlatform(GITLEAKS_CHECKSUMS, platform, arch);
  const url = `https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_${key}.tar.gz`;
  return installTool({ name: 'gitleaks', version: GITLEAKS_VERSION, url, sha256, archive: 'tar.gz', arch });
}

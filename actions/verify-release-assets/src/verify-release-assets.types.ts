import type { Repository } from '@simbo/github-utils';

/**
 * Parsed inputs for the verify-release-assets action.
 */
export interface ParsedActionInputs {
  token: string;
  repository: Repository;

  /**
   * The tag, without `refs/tags/`.
   */
  tag: string;

  /**
   * Asset names or glob patterns; empty for all assets.
   */
  assetPatterns: string[];

  /**
   * The directory to download into; empty for a new temporary directory.
   */
  directory: string;

  /**
   * The name of the checksums asset; empty if the check is off.
   */
  checksumsFile: string;

  allowPrerelease: boolean;

  /**
   * The expected release ID; `undefined` if the check is off.
   */
  expectedReleaseId: number | undefined;

  requireImmutable: boolean;
}

/**
 * A release asset as returned by the GitHub API.
 */
export interface ReleaseAsset {
  id: number;
  name: string;
  size: number;

  /**
   * The digest GitHub computed on upload, such as `sha256:<hex>`; `null` for
   * assets uploaded before GitHub computed digests.
   */
  digest?: string | null;

  /**
   * `uploaded` for a complete asset.
   */
  state: string;

  /**
   * The API URL of the asset, which redirects to the download.
   */
  url: string;
}

/**
 * A release as returned by the GitHub API.
 */
export interface Release {
  id: number;
  tag_name: string;
  name?: string | null;
  draft: boolean;
  prerelease: boolean;

  /**
   * Missing on servers without immutable releases.
   */
  immutable?: boolean;

  html_url: string;
}

/**
 * The directory the assets are downloaded into.
 */
export interface TargetDirectory {
  /**
   * The absolute path, with symbolic links resolved.
   */
  path: string;

  /**
   * A directory the action created, to remove after a failure; `undefined` if
   * the directory existed.
   */
  created: string | undefined;
}

/**
 * A downloaded and verified asset.
 */
export interface VerifiedFile {
  name: string;

  /**
   * The absolute path of the file.
   */
  path: string;

  size: number;

  /**
   * The SHA-256 digest in lowercase hexadecimal.
   */
  sha256: string;
}

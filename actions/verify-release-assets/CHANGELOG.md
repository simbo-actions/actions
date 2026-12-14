# verify-release-assets

## 1.0.0

### Major Changes

- 58a6fa4: Download the assets of a published GitHub release and verify them
  against the release, GitHub's digests, and `SHA256SUMS`.

  - Reads the published release of a tag and fails for another tag, a draft, a
    prerelease unless allowed, another release ID than expected (by default the
    release of a triggering `release` event of the same repository and tag), or
    a mutable release with `require-immutable`.
  - Selects assets by names and glob patterns; every pattern must match.
  - Downloads through the GitHub API without sending the token to the download
    host, with retries, and never overwrites a file.
  - Verifies the size and the SHA-256 digest of every file against the digest
    GitHub computed on upload and against the checksums file of the release, and
    removes the downloaded files after any failure.
  - Outputs the release ID, tag, URL, tag commit, immutability, the directory,
    and the verified files as JSON, and writes them to the job summary.

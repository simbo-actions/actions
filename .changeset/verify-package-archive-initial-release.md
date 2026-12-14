---
'verify-package-archive': major
---

Verify an npm package archive against its `SHA256SUMS` and the expected package
name and version.

- Reads `SHA256SUMS` in a directory inside the workspace or the temporary
  directory of the runner, which must list exactly the expected archive; its
  name is derived from the name and version as `pnpm pack` names archives, or
  given with `archive`.
- Verifies the SHA-256 digest of the archive, the name and version in its
  `package/package.json`, ignoring build metadata, and that it has no
  `workspace:` ranges.
- Validates the package name and the SemVer version like `parse-release-tag`.
- Explains every mismatch with the input to check, including a missing archive.
- Outputs the path, the digest, and the name, version, and `private` of the
  packed manifest, and writes them to the job summary.

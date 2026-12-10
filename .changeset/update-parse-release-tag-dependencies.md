---
'parse-release-tag': patch
---

Update dependencies.

- `@simbo/github-actions-utils` ^1.2.1
- `@simbo/release-tag` ^1.2.0: it parses versions with `semver`, the version
  parser of npm.
- Indirect dependencies in the lockfile, among them `undici` 6.29.2 with fixes
  for four security vulnerabilities.

Versions with more than 256 characters now fail as invalid, as in npm.

---
'changesets-required': patch
'changesets-status': patch
---

Update dependencies.

- `@simbo/changesets-utils` ^1.2.0: an unknown base ref now fails with a message
  such as `Cannot resolve the Git ref "main" to a commit.`
- `@simbo/github-actions-utils` ^1.2.1
- Indirect dependencies in the lockfile, among them `tinyexec` 1.5.1 and
  `undici` 6.29.2 with fixes for four security vulnerabilities.

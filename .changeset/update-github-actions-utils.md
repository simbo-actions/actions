---
'apply-repository-settings': patch
'floating-version-tags': patch
'signed-commit': patch
'staged-release': patch
---

Update `@simbo/github-actions-utils` to ^1.1.3.

- It parses the input `repository` with `@simbo/github-repository`; the accepted
  `owner/repo` format and the error messages stay the same.

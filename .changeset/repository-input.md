---
'apply-repository-settings': patch
'floating-version-tags': patch
'signed-commit': patch
'staged-release': patch
---

Parse the input `repository` with `parseRepository` from
`@simbo/github-actions-utils`.

- If neither the input nor `GITHUB_REPOSITORY` is set, the error says so instead
  of reporting an invalid empty value.
- The names `.` and `..` are rejected as repository names.

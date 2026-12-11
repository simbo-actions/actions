---
'signed-commit': patch
---

Detect missing paths, symbolic links, and files in the working tree with
`getPathType()` of `@simbo/accessible`.

- A path that cannot be read, such as one in a directory without permissions,
  fails with its error, such as `EACCES`, instead of counting as missing, which
  committed the deletion of a tracked file.

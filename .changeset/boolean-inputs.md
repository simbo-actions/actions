---
'apply-repository-settings': patch
'floating-version-tags': patch
'gitleaks-scan': patch
'signed-commit': patch
'staged-release': patch
---

Parse boolean inputs with `parseBoolean` from `@simbo/github-actions-utils`.

- Boolean inputs accept `true`, `True`, `TRUE`, `false`, `False`, and `FALSE`,
  like `getBooleanInput` of `@actions/core`. Other spellings, such as `tRuE`,
  are no longer accepted.
- An invalid value names all accepted values in the error message.

---
'gitleaks-scan': patch
'signed-commit': patch
---

Parse inputs with a fixed set of values with `parseOption` from
`@simbo/github-actions-utils`.

- The values must match exactly, in lowercase as documented; other spellings,
  such as `Warn`, are no longer accepted.

---
'gitleaks-scan': patch
'signed-commit': patch
---

Parse inputs with a fixed set of values with `parseOption` from
`@simbo/github-actions-utils` ^1.1.0.

- The values are still compared without regard to case, such as `Warn` for
  `warn`.
- The error for an unknown value ends in `; case-insensitive)`.

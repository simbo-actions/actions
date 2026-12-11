---
'staged-release': patch
---

Parse the inputs `make-latest` and `if-released` with `parseOption()` of
`@simbo/github-actions-utils`.

- An invalid value is shown as given and the message adds that the options are
  case-insensitive, such as
  `Invalid input "make-latest": "Yes" (expected one of: true, false, legacy; case-insensitive).`

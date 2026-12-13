---
'staged-release': patch
---

Format the asset sizes in the job summary with `formatSize()` of
`@simbo/github-actions-report`.

- Sizes from 1 GiB are shown in GiB.
- Rounding carries over to the next unit, for example 1048575 bytes are shown as
  `1.0 MiB` instead of `1024.0 KiB`.
- Update `@simbo/github-actions-report` to ^1.2.0.

---
'gitleaks-scan': patch
---

Read the SARIF report and write the findings with `@simbo/sarif` and
`@simbo/github-actions-report`.

- A finding in a file outside of the workspace names its file and line as
  `… (/path/to/file:12)` at the end of the annotation, instead of
  `…, at /path/to/file:12.`
- An invalid SARIF report fails with the message of `@simbo/sarif`.
- Add `@simbo/sarif`, `@simbo/github-actions-report`, and `@simbo/plural`;
  remove `escape-html` and `is-path-inside`.

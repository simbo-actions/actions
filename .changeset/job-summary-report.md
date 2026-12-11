---
'apply-repository-settings': patch
'changelog-section': patch
'changesets-required': patch
'changesets-status': patch
'floating-version-tags': patch
'github-app-bot-user': patch
'parse-release-tag': patch
'signed-commit': patch
'staged-release': patch
---

Write the job summary with `@simbo/github-actions-report`.

- `code()`, `headerRow()`, and `statusLine()` replace the own markup; the job
  summary stays the same.
- Remove the dependency `escape-html`.

---
'signed-commit': patch
---

Find the repository root with `@simbo/git-repository` and check commit SHAs with
`isCommitSha()` of `@simbo/github-actions-utils`.

- Without Git on the runner, the action fails instead of skipping the local
  sync.
- Remove the unused dependency `@simbo/accessible`.

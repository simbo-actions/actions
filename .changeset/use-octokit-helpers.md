---
'changelog': patch
---

Use the helpers of `@simbo/github-actions-octokit` and
`@simbo/github-actions-utils` in the actions.

- `HTTP_STATUS` and `hasStatus()` replace the own HTTP status constants and
  checks in apply-repository-settings, signed-commit, and staged-release.
- The type `Repository` replaces the own `RepositoryRef` interfaces.

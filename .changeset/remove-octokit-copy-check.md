---
'changelog': patch
---

Stop checking for identical copies of the Octokit client, which the actions now
take from `@simbo/github-actions-octokit`.

- `check-actions` no longer compares `create-octokit.ts` across the actions.
- `ARCHITECTURE.md`, `DEVELOPMENT.md`, and the roadmap describe the shared
  packages instead of the copies.

---
'changelog': patch
---

Add a runbook for updating all npm dependencies at once.

- `MAINTAINING.md` describes the steps from `ncu:patch` to `ncu:latest`, then
  `pnpm update -r` for the locked indirect dependencies, `pnpm audit`, and the
  changesets by comparing the bundles.
- `ncu:latest` also skips `typescript`, which follows the peer ranges of
  `@simbo/tsconfig` and `typescript-eslint`.
- The `ncu` scripts skip `pnpm`, which is updated on its own through
  `packageManager`.

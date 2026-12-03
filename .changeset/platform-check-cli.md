---
'changelog': patch
---

Add `pnpm run check:platform` to check whether the Node.js and ECMAScript
targets of the monorepo are still current.

- Uses `@simbo/platform-check-cli` ^1.1.6, configured in
  `platform-check.config.yml`.
- Node.js 22 and 26 are dropped release lines, as the actions run on the
  `node24` runtime of the runner.
- Runs on demand, as described in the new runbook "Platform Targets" in
  MAINTAINING.md; it is not part of `preflight` or CI.

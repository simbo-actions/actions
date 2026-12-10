---
'platform-check': major
---

Add the action `platform-check`, which checks whether the Node.js and ECMAScript
targets of a repository are still current and tracks findings in an issue.

- Runs `@simbo/platform-check` from the bundle, with TypeScript and the data
  packages of the checked repository; `web-features` is needed only for browser
  targets.
- Writes the report to the job summary and the outputs `status`, `findings`,
  `report`, and `issue-url`.
- Creates an issue for findings, updates it on later runs, and closes it once
  everything is current; errors leave it unchanged.
- Finds its issue by title and author, optionally by label, and fails on
  findings only with `fail-on-findings`.

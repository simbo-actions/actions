---
'changesets-required': patch
---

Read the event payload with `readEventPayload()` of
`@simbo/github-actions-utils`.

- An event file that cannot be read fails with
  `Cannot read the event payload from "<path>".`
- An event file that is not a JSON object fails with
  `Invalid event payload in "<path>" (expected a JSON object).`, also for
  invalid JSON, which failed with a parse error before; a JSON value other than
  an object no longer counts as an event without pull request.
- The list of changed files in a message is shortened with `truncateList()` of
  `@simbo/github-actions-report`, as before.

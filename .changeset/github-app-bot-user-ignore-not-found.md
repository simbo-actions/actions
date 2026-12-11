---
'github-app-bot-user': patch
---

Detect a missing bot user with `ignoreNotFound()` of
`@simbo/github-actions-octokit`.

- The error for an unknown app slug keeps its message, but no longer names the
  404 response of the API as its cause.

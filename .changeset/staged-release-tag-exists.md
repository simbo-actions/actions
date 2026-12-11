---
'staged-release': patch
---

Check that the tag exists with `ignoreNotFound()` of
`@simbo/github-actions-octokit`.

- A missing tag fails with the same message as before, without the error of the
  API as cause.

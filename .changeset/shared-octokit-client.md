---
'apply-repository-settings': patch
'floating-version-tags': patch
'github-app-bot-user': patch
'signed-commit': patch
'staged-release': patch
---

Create the GitHub API client with `@simbo/github-actions-octokit` ^1.0.2 instead
of an own copy.

- Requests that hit a rate limit still wait as long as GitHub asks for and are
  retried up to 4 times, with the same warnings.
- `@actions/github` and `@octokit/plugin-throttling` are no longer direct
  dependencies; the package brings them.

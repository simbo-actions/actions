---
'apply-repository-settings': patch
'floating-version-tags': patch
'github-app-bot-user': patch
'gitleaks-scan': patch
'signed-commit': patch
'staged-release': patch
---

Run the action with `runAction` from `@simbo/github-actions-utils` ^1.0.2.

- A failure reports its message followed by one `Caused by:` line for each error
  in its cause chain.
- The stack trace of a failure appears in the debug log.

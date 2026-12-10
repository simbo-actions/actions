---
'apply-repository-settings': patch
'changelog-section': patch
'floating-version-tags': patch
'github-app-bot-user': patch
'gitleaks-scan': patch
'staged-release': patch
---

Update dependencies.

- `@simbo/github-actions-utils` ^1.2.1
- Indirect dependencies in the lockfile, among them `undici` 6.29.2 with fixes
  for four security vulnerabilities.

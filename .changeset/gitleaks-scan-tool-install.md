---
'gitleaks-scan': patch
---

Install Gitleaks with `@simbo/github-actions-tool-install`.

- An unsupported runner fails with
  `Unsupported platform linux_x64 (supported: …).` instead of
  `Unsupported runner: linux x64 (…).`
- Add `@simbo/github-actions-tool-install`; remove `@actions/tool-cache`.

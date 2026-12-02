---
'apply-repository-settings': patch
'gitleaks-scan': patch
'signed-commit': patch
'staged-release': patch
---

Escape the text of the job summary with `escape-html` ^1.0.3 instead of an own
function.

- The output stays the same: `&`, `<`, `>`, `"` and `'` become HTML entities.

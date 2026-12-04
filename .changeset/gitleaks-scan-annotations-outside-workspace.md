---
'gitleaks-scan': patch
---

Annotate findings in files outside of the workspace without a location.

- Such a finding got an annotation with a `../` path that GitHub cannot show.
- The check whether a file is inside the workspace uses `is-path-inside`, which
  is bundled, so a directory such as `..config` still counts as inside.

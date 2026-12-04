---
'gitleaks-scan': patch
---

Annotate findings in files outside of the workspace without a location.

- Such a finding got an annotation with a `../` path that GitHub cannot show.
  Its annotation now has no file and line; the message names the file and line
  instead.
- The check whether a file is inside the workspace uses `is-path-inside`, which
  is bundled, so a directory such as `..config` still counts as inside.
- Workspace and working directory are compared with symbolic links resolved, so
  a workspace path with a symbolic link does not put every finding outside.
- The README describes annotations of findings outside of the workspace.

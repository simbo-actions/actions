---
'changesets-status': patch
---

Annotate problems on files in directories whose names start with two dots.

- A file such as `..config/a.md` inside the workspace counted as outside of it
  and got an annotation without a file.
- The check whether a file is inside the workspace now uses `is-path-inside`.

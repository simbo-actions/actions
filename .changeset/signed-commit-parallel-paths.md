---
'signed-commit': patch
---

Read the files to commit in parallel, up to 8 paths at a time.

- Explicit additions and detected changes are read with `p-map` ^7.1.1 instead
  of one after another; each path starts its own file reads or Git processes, so
  the limit keeps large commits from starting hundreds of them at once.
- The files stay sorted by path. If several paths are invalid, the error names
  the first one found, which is not always the first in the list.

---
'signed-commit': patch
---

Check with `is-path-inside` whether a file leads outside of the working
directory.

- It replaces the hand-written prefix comparison of the resolved paths; the
  behavior stays the same.
- `is-path-inside` is bundled.

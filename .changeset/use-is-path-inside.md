---
'signed-commit': patch
---

Check with the bundled `is-path-inside` whether a file leads outside of the
working directory.

- It replaces a prefix comparison of the resolved paths.
- A working directory at the file system root no longer rejects every file.

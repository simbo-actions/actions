---
'changelog': patch
---

Stop expecting circular dependencies of `execa` when bundling `signed-commit`.

- `@simbo/git-changes` 4.1 no longer depends on `execa`, so its warnings no
  longer occur.

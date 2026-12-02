---
'signed-commit': patch
---

Update `@simbo/git-changes` to ^4.1.4, which runs Git with `@simbo/git-exec`
instead of `execa`.

- `detect-changes` finds the repository root with `git rev-parse`, so in a
  linked worktree or a submodule it reads the changes of that worktree or
  submodule instead of an enclosing repository.
- `execa` and its dependencies are no longer bundled; the bundle shrinks from
  about 697 kB to 577 kB.

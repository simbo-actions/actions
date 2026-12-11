---
'signed-commit': patch
---

Pass the branch and tag names to Git so that they are never read as options.

- `git switch` gets the branch as `--force-create=<branch>`, `git tag` the tag
  after `--end-of-options`.

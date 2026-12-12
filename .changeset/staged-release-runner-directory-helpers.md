---
'staged-release': patch
---

Read the body file and upload the assets by their resolved paths, checked with
the shared helpers of `@simbo/github-actions-utils`.

- After the check that a file is inside the workspace or the temporary directory
  of the runner, the action reads and uploads the file by its path with symbolic
  links resolved, so that the path cannot be replaced by a link after the check.
- `GITHUB_WORKSPACE` must be set, as it is on every runner; the action no longer
  falls back to the current working directory.
- The input `assets` also accepts lines that end with a carriage return only.
- Update `@simbo/github-actions-utils` to ^1.4.0 and remove `is-path-inside`.

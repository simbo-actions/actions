---
'staged-release': patch
---

Upload assets and read `body-file` only from inside the workspace or the
temporary directory of the runner.

- A file elsewhere, also through a symbolic link in a parent directory, fails
  the action, so that no other file of the runner is published.

Files outside of `GITHUB_WORKSPACE` and `RUNNER_TEMP` now fail the action; move
them into the checkout or `RUNNER_TEMP` first.

---
'gitleaks-scan': patch
---

Resolve the commits of the event, install Gitleaks, and report the findings with
shared `@simbo` packages.

- Pushes of annotated tags are scanned from the commit the tag points to,
  instead of failing because the head commit is not in the repository.
- The commits of a new branch or a force push exclude exactly the pushed branch
  of every remote (`--exclude=<remote>/<branch>`); a new tag is compared with
  all remote branches. The options passed to `git log` end with
  `--end-of-options <sha>`.
- A finding in a file outside of the workspace names its file and line as
  `… (/path/to/file:12)` at the end of the annotation, instead of
  `…, at /path/to/file:12.`
- An unsupported runner fails with
  `Unsupported platform linux_x64 (supported: …).` instead of
  `Unsupported runner: linux x64 (…).`
- An invalid SARIF report or event file fails with the messages of
  `@simbo/sarif` and `@simbo/github-actions-utils`.
- Add `@simbo/git-repository`, `@simbo/github-event-commits`,
  `@simbo/github-actions-tool-install`, `@simbo/github-actions-report`,
  `@simbo/sarif`, and `@simbo/plural`; update `@simbo/github-actions-utils` to
  ^1.3.0; remove `@actions/tool-cache`, `@simbo/git-exec`, `escape-html`, and
  `is-path-inside`.

---
'gitleaks-scan': patch
---

Resolve the commits of the event with `@simbo/github-event-commits`.

- Pushes of annotated tags are scanned from the commit the tag points to,
  instead of failing because the head commit is not in the repository.
- The scanned commits are named as resolved in the repository, such as the
  commit of an annotated tag instead of the tag object.
- The commits of a new branch or a force push exclude exactly the pushed branch
  of every remote (`--exclude=<remote>/<branch>`); a new tag is compared with
  all remote branches. The options passed to `git log` end with
  `--end-of-options <sha>`.
- A new branch or a force push in a shallow clone warns that only the commits of
  the clone are scanned, like a scan of the whole history already did.
- An event file that cannot be read or is not a JSON object fails with the
  messages of `@simbo/github-actions-utils`, and a missing commit names the
  error of `@simbo/git-repository` as its cause.
- Add `@simbo/github-event-commits` and `@simbo/git-repository`; remove
  `@simbo/git-exec`.

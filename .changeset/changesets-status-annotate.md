---
'changesets-status': patch
---

Annotate problems with `annotate()` of `@simbo/github-actions-report`.

- A problem in a file outside of the workspace names the file at the end of its
  message, such as `Invalid front matter (/path/to/.changeset/a.md)`, instead of
  leaving the file out.
- Annotation paths use forward slashes on every platform.
- Remove the dependency `is-path-inside`.

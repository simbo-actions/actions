---
'staged-release': patch
---

Check that the tag exists with `@simbo/github-tags`.

- A tag that does not point to a commit fails with
  `The tag "<tag>" does not point to a commit (found: <type>).`
- A missing tag fails with the same message as before, without the error of the
  API as cause.

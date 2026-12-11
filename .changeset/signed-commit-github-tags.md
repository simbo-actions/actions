---
'signed-commit': patch
---

Create tags with `@simbo/github-tags`.

- The messages for a tag that cannot be created say "the tag", such as
  `Failed to create the tag "v1.0.0": it already exists on <sha> as a lightweight tag, not as an annotated tag.`
  and `Failed to create the tag "v1.0.0": it already exists or is not allowed.`
- An existing annotated tag is resolved through nested tag objects to its
  commit.

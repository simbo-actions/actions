---
'signed-commit': patch
---

Create tags with `@simbo/github-tags`.

- An existing tag on another commit or of another kind fails with slightly
  changed messages, such as
  `Failed to create the tag "v1.0.0": it already exists on <sha> as a lightweight tag, not as an annotated tag.`
- An existing annotated tag is resolved through nested tag objects to its
  commit.

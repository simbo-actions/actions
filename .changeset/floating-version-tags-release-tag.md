---
'floating-version-tags': patch
---

Parse and compare versions with `@simbo/release-tag`.

- Versions follow SemVer 2.0.0 with safe integers; a tag with a version beyond
  that is no version tag.
- A tag with an invalid suffix, such as `v1.2.3-`, fails with the message for
  tags that are no version tags, instead of the one for prereleases.

---
'signed-commit': patch
---

Check branch and tag names with `@simbo/git-refs`.

- An invalid name says what is wrong with it, such as
  `Invalid input "tags": "v1..0" is not a valid tag name; it contains "..".`; so
  does an invalid `base`.
- The branch name `HEAD` and the tag name `HEAD` are rejected, as Git does.

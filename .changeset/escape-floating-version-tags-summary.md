---
'floating-version-tags': patch
---

Escape HTML in the job summary.

- The repository, the release, the tag names, and the details of each tag are
  escaped, so characters like `<`, `>`, and `&` show as text.
- Add `escape-html` ^1.0.3 to the bundled dependencies.

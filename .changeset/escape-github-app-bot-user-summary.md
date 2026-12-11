---
'github-app-bot-user': patch
---

Escape HTML in the job summary.

- The login, the link to the app, and the Git author are escaped, so characters
  like `&` and `"` show as text and cannot break the link.
- Add `escape-html` ^1.0.3 to the bundled dependencies.

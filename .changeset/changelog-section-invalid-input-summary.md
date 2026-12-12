---
'changelog-section': patch
---

Show an invalid input in the job summary, like every other failure.

- Before, an invalid input such as `heading-level: 9` failed the action with an
  empty job summary; the error was only in the log.
- The README names the failure summary in "How It Works".

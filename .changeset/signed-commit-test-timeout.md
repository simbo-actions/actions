---
'changelog': patch
---

Raise the test timeout of `signed-commit` to 15 seconds, as its Git tests can
exceed the default of 5 seconds under load.

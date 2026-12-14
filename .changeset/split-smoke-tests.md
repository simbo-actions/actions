---
'changelog': patch
---

Split the workflow `smoke-tests` into one called workflow per action and kind of
test.

- `smoke-tests.yml` builds the actions, creates the sandbox if it is missing,
  removes the leftovers of finished runs in the new job `sandbox-cleanup`, and
  calls `smoke-test-<action>.yml` for the read-only tests and
  `smoke-test-<action>-sandbox.yml` for the write tests.
- Decide once, in the job `build`, whether the write tests run; the cleanup and
  the write tests wait for a successful build.
- Only the workflows of the write tests get the key of the sandbox app; the job
  that applies the repository settings to the sandbox no longer needs
  `actions: read`, and its token no longer requests `contents: write`.
- The tests themselves are unchanged; their checks are now named
  `smoke-tests / <job> / test`.
- Update the docs on smoke tests and on adding an action.

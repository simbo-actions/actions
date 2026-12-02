---
'changelog': patch
---

Pass optional arguments as an options object, as
`unicorn/prefer-options-parameter` of `@simbo/eslint-config` 7 requires.

- `SettingsClient.readAll()` in `apply-repository-settings` takes `key` and
  `parameters` in one options object.
- The test helper `setup()` of `signed-commit` requires its inputs.

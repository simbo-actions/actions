---
'gitleaks-scan': patch
---

Check that the `config` and `baseline-path` inputs are readable files.

- The check used to accept any existing path, so a directory only failed later
  inside Gitleaks with a less clear message.
- It now uses `isReadableFile` from `@simbo/accessible`, which is bundled.
- The README names directories as invalid input.
- The error message is now
  `Invalid input "<input>": "<path>" is not a readable file in "<working-directory>".`

A workflow that passes a directory to one of these inputs now fails early,
before Gitleaks is installed, with the new message. Workflows with valid files
are not affected.

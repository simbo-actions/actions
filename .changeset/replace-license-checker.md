---
'changelog': patch
---

Check the licenses of the bundled dependencies with `pnpm-license-check` instead
of `license-checker-rseidelsohn`.

- `@simbo/pnpm-license-check-cli` reads the licenses from `pnpm licenses list`
  and evaluates SPDX expressions: an `AND` or a `WITH` exception no longer
  passes just because it contains an allowed license.
- The allowed licenses and the checked workspaces move to
  `pnpm-license-check.config.yml`.
- `@npmcli/arborist`, `pacote`, `node-gyp`, `tar` 7, and `glob` 13 leave the
  lockfile, so their 18 accepted osv-scanner findings are removed.

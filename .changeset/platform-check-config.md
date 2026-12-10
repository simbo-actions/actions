---
'changelog': patch
---

Prepare the platform check of the repository for the action `platform-check`,
which loads TypeScript and the data packages from the repository root.

- The root `package.json` adds `typescript` and `@mdn/browser-compat-data` as
  `devDependencies`.
- `platform-check.config.yml` limits the presets to `@simbo/tsconfig/node`; the
  workspaces resolve all presets of `@simbo/tsconfig`, and those for `browser`
  and `universal` would need `web-features`.

---
'changelog': patch
---

Update `@simbo/platform-check-cli` to ^2.0.2.

- It loads TypeScript and its data from the repository, so `typescript` ^6.0.3
  and `@mdn/browser-compat-data` ^8.1.12 are devDependencies of the root.
- `platform-check.config.yml` limits the check to the Node.js preset of
  `@simbo/tsconfig`; the browser and universal presets would also need
  `web-features`.

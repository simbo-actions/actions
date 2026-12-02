---
'changelog': patch
---

Update development dependencies.

- `@simbo/eslint-config` to ^7.0.0 and `@simbo/tsconfig` to ^5.0.0
- `@changesets/cli` to ^3.1.0, `@commitlint/cli` to ^21.3.0, `cspell` to
  ^10.6.0, `eslint` to ^10.16.0 and `rollup` to ^4.69.1
- `@simbo/commitlint-config` to ^3.0.1, `@simbo/cspell-config` to ^3.1.1 and
  `@simbo/monorepo-packages-list-cli` to ^3.0.9
- `@types/node` to ^24.19.4 and pnpm to 12.25.1
- `@simbo/stringify-error` to ^3.1.0 in `gitleaks-scan`, without a change to its
  bundle
- All locked dependencies to the newest versions within their ranges.
- `write-package` 8.0.0 is excluded from the minimum release age until
  2026-12-02T15:30Z, as `@simbo/monorepo-packages-list-cli` 3.0.9 requires it.

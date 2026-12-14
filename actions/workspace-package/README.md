# Workspace Package _(GitHub Action)_

A GitHub Action to find one package of a workspace by name or folder, check its
version, and output its metadata.

A publish workflow knows a package only by its release tag, for example
`@scope/name/v1.2.3` or `name/v1.2.3`.  
This action finds the package that the tag names, checks that its `package.json`
has the version of the tag, and returns its folder, manifest, changelog, and
more, so that the next steps can build, pack, and release it.  
It reads only `package.json` files: no installed dependencies, no package
manager, no token.

It fits between
[`simbo-actions/parse-release-tag`](https://github.com/simbo-actions/parse-release-tag),
which splits the tag, and
[`simbo-actions/changelog-section`](https://github.com/simbo-actions/changelog-section),
which reads the release notes. It sees the same packages as
[`simbo-actions/version-bumps`](https://github.com/simbo-actions/version-bumps),
which builds the tags.

## Contents

- [How It Works](#how-it-works)
- [Usage](#usage)
- [Examples](#examples)
- [Inputs](#inputs)
- [Outputs](#outputs)
- [Token and Permissions](#token-and-permissions)
- [Security](#security)
- [Limitations](#limitations)
- [About Simbo's Actions](#about-simbos-actions)

## How It Works

1. Finds the packages from `working-directory`, as `version-bumps` does:
   - in a monorepo (npm, pnpm, Yarn, Bun, Lerna, or Rush workspaces), its
     workspaces, and with `include-root` also its root package;
   - otherwise the nearest package.

   The working directory and the root must be inside the workspace or the
   temporary directory of the runner.

2. Reads the `package.json` of every package. Only `name` is required.
3. Selects the package that matches every given selector:
   - `name`: the package name, exactly;
   - `slug`: the package name without scope;
   - `dir`: the folder name, or with a `/` the path relative to the root. The
     root package has no folder name, as `{dir}` in `version-bumps`.

   Without any selector, the only package is selected, which fits a repository
   with a single package. No match, more than one match, or no selector for
   several packages fails the action, and the message lists the packages.

4. Checks the version if `expect-version` is set: the `version` of the manifest
   must be the same, including prerelease and build metadata.
5. Sets the outputs and shows the package in the job summary. On a failure, the
   job summary shows the error.

Packages are found with
[`@simbo/monorepo-utils`](https://npmjs.com/package/@simbo/monorepo-utils).

## Usage

Pin the action by commit SHA, with the version as a comment.  
This is recommended: a SHA cannot change.

For convenience, the floating tag `@vX` follows the latest stable release of
major version `X`.  
It moves only forward and only by the release process, but it can change.

```yaml
on:
  push:
    tags: ['*/v*']

jobs:
  publish:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - name: 🛎️ Checkout
        uses: actions/checkout@<SHA> # vX.Y.Z
        with:
          persist-credentials: false

      - name: 🏷️ Parse Release Tag
        id: tag
        uses: simbo-actions/parse-release-tag@<SHA> # vX.Y.Z
        with:
          tag-format: '{dir}/v{version}'

      - name: 📦 Find Package
        id: pkg
        uses: simbo-actions/workspace-package@<SHA> # vX.Y.Z
        with:
          dir: ${{ steps.tag.outputs.dir }}
          expect-version: ${{ steps.tag.outputs.version }}

      - name: 📝 Read Release Notes
        id: notes
        uses: simbo-actions/changelog-section@<SHA> # vX.Y.Z
        with:
          file: ${{ steps.pkg.outputs.changelog }}
          version: ${{ steps.tag.outputs.version }}
```

`changelog` is set even if the package has no changelog, so that
`changelog-section` fails instead of reading the changelog of the repository
root. Check `has-changelog` to allow packages without one.

## Examples

### Single-Package Repository

Without a selector, the only package is selected:

```yaml
- name: 🏷️ Parse Release Tag
  id: tag
  uses: simbo-actions/parse-release-tag@<SHA> # vX.Y.Z

- name: 📦 Check the Version
  uses: simbo-actions/workspace-package@<SHA> # vX.Y.Z
  with:
    expect-version: ${{ steps.tag.outputs.version }}
```

### Scoped Names and Cross-Checks

Every given selector must match the same package:

```yaml
- name: 🏷️ Parse Release Tag
  id: tag
  uses: simbo-actions/parse-release-tag@<SHA> # vX.Y.Z
  with:
    tag-format: '{name}/v{version}'

- name: 📦 Find Package
  id: pkg
  uses: simbo-actions/workspace-package@<SHA> # vX.Y.Z
  with:
    name: ${{ steps.tag.outputs.name }}
    dir: packages/${{ steps.tag.outputs.slug }}
    expect-version: ${{ steps.tag.outputs.version }}
```

### Skip Private Packages and Read Other Fields

```yaml
- name: 📦 Find Package
  id: pkg
  uses: simbo-actions/workspace-package@<SHA> # vX.Y.Z
  with:
    name: '@scope/name'

- name: 🚀 Publish
  if: steps.pkg.outputs.private == 'false'
  env:
    PACKAGE_PATH: ${{ steps.pkg.outputs.path }}
    ACCESS:
      ${{ fromJSON(steps.pkg.outputs.package-json).publishConfig.access ||
      'public' }}
  run: echo "Publishing $PACKAGE_PATH with access $ACCESS"
```

## Inputs

| Input               | Description                                                                                 | Required | Default |
| ------------------- | ------------------------------------------------------------------------------------------- | -------- | ------- |
| `name`              | The package name, for example `@scope/name`                                                 | false    |         |
| `slug`              | The package name without scope, for example `name`                                          | false    |         |
| `dir`               | The folder name, for example `name`, or with a `/` the path relative to the root            | false    |         |
| `expect-version`    | The version the package must have; a leading `v` is ignored                                 | false    |         |
| `working-directory` | A directory inside the repository; the monorepo root, or else the nearest package, is found | false    | `.`     |
| `include-root`      | Whether the root package of a monorepo can be selected                                      | false    | `false` |

Empty inputs count as not given, so an empty output of another step needs no
condition.

## Outputs

| Output          | Description                                                                | Example                              |
| --------------- | -------------------------------------------------------------------------- | ------------------------------------ |
| `name`          | The package name                                                           | `@scope/name`                        |
| `slug`          | The package name without scope                                             | `name`                               |
| `dir`           | The folder name, the value of `{dir}`; empty for a root package            | `name`                               |
| `path`          | The folder relative to the root of the monorepo or package; `.` for a root | `packages/name`                      |
| `version`       | The version of the manifest, as written; empty if it has none              | `1.2.3`                              |
| `private`       | Whether the package is private                                             | `false`                              |
| `manifest`      | The absolute path of the `package.json`                                    | `/home/…/packages/name/package.json` |
| `changelog`     | The absolute path of `CHANGELOG.md` in the package folder, also if missing | `/home/…/packages/name/CHANGELOG.md` |
| `has-changelog` | Whether the changelog exists                                               | `true`                               |
| `root`          | The absolute path of the root of the monorepo or the single package        | `/home/runner/work/repo/repo`        |
| `monorepo`      | Whether the root is a monorepo                                             | `true`                               |
| `package-json`  | The `package.json` as JSON, as read                                        | `{"name":"@scope/name",…}`           |

`name`, `path`, `dir`, `version`, and `private` mean the same as the fields of
`packages` in `version-bumps`. The absolute paths have symbolic links resolved.

## Token and Permissions

The action needs no token.  
The job needs `contents: read` for the checkout.

## Security

- **No secrets needed:** the action reads only `package.json` files and has no
  network access.
- **No code from the repository:** it runs no package manager and no script of
  the checked-out repository.
- **No files outside the checkout:** the working directory and the root must be
  inside the workspace or the temporary directory of the runner, with symbolic
  links resolved, so that no `package.json` above the checkout is read.
- **Values from the repository:** all outputs come from the checked-out
  repository as they are. Pass them to scripts via `env`, never via `${{ }}`
  inside a script.
- **Output:** names, versions, and errors in the job summary are escaped.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify workspace-package-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

- Only `package.json`; no `package.yaml` and no other ecosystems.
- npm, Yarn, and Bun workspaces are found only next to their lockfile; without
  it, the repository is read as a single package. The action then warns, and an
  error message without a match says so.
- The root package of a monorepo is selected only with `include-root`, and never
  by `dir`.
- Only `CHANGELOG.md` with this exact name counts as the changelog.
- The version is compared exactly; no ranges.
- Runs on Linux runners only (x64 and arm64).

## About Simbo's Actions

This action is part of [Simbo's Actions](https://github.com/simbo-actions), a
collection of GitHub Actions that are developed in one monorepo and published to
their own repositories by an automated release process.

- **Built from source in CI.** Every release is built in
  [`simbo-actions/actions`](https://github.com/simbo-actions/actions), committed
  to this repository as a verified commit, and published with checksums and
  build provenance. Nothing in this repository is edited by hand.
- **Tags that only move forward.** A version tag `vX.Y.Z` never changes. The
  major tag `vX` is moved only by the release process, to the latest stable
  release.
- **One standard for every action.** Strict TypeScript, tests with at least 90 %
  coverage, least-privilege tokens, pinned dependencies that are updated after a
  cooldown, and scans for secrets and vulnerabilities; see the
  [standards](https://github.com/simbo-actions/actions/blob/main/STANDARDS.md).
- **Tested on GitHub.** Before each release, every action runs in integration
  tests on GitHub; actions that write run against a sandbox repository.

Issues, questions, and contributions go to
[`simbo-actions/actions`](https://github.com/simbo-actions/actions).

## License

[MIT © Simon Lepel](https://simbo.mit-license.org/@2026)

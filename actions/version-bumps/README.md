# Version Bumps _(GitHub Action)_

A GitHub Action to find the packages whose version changed against a Git ref and
build their release tags by a tag template.

After a tool has bumped versions, for example `changeset version`,
release-please, Lerna, or a manual edit, a release needs to know which packages
to tag.  
This action compares the `version` of every package in the working tree with a
Git revision and returns the bumped packages as JSON and their tags as a list
that fits the input `tags` of
[`simbo-actions/signed-commit`](https://github.com/simbo-actions/signed-commit).  
It
reads only `package.json` files and the Git history: no installed dependencies,
no package manager, no token.

The tags use the same template as
[`simbo-actions/parse-release-tag`](https://github.com/simbo-actions/parse-release-tag),
so the publish workflow can split every tag again.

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

1. Parses the template in `tag-format`.
2. Resolves `base` to a commit in the Git repository of `working-directory`.
3. Finds the packages from `working-directory`:
   - in a monorepo (npm, pnpm, Yarn, Bun, Lerna, or Rush workspaces), its
     workspaces, and with `include-root` also its root package;
   - otherwise the nearest package.

   It reads the `package.json` of every package at the base commit.

4. Compares the versions by [SemVer 2.0.0](https://semver.org/) precedence:
   - a higher version is a bump;
   - a package without a manifest or a valid version at the base is new and
     counts as a bump;
   - a version that differs only in build metadata, like `1.2.3+sha.5`, is not;
   - a lower version fails the action.
5. Leaves out private packages if `include-private` is `false`, without checking
   them, and fails on a prerelease unless `allow-prerelease` is `true`.
6. Builds a tag for every bump and fails if two bumps get the same tag.
7. Sets the outputs and shows the bumps in the job summary.  
   Fails if no package is bumped, unless `fail-on-none` is `false`. On a
   failure, the job summary shows the error.

Packages are found with
[`@simbo/monorepo-utils`](https://npmjs.com/package/@simbo/monorepo-utils), and
tags are built with
[`@simbo/release-tag`](https://npmjs.com/package/@simbo/release-tag).

### Templates

| Placeholder | Value                                       | Example       |
| ----------- | ------------------------------------------- | ------------- |
| `{name}`    | The npm package name with an optional scope | `@scope/name` |
| `{slug}`    | The package name without scope              | `name`        |
| `{dir}`     | The folder name of the package              | `name`        |
| `{version}` | The SemVer version without prefix           | `1.2.3`       |

Everything else in a template is literal text.  
The root package has no `{dir}`: its folder name is only the name of the
checkout. A template with `{dir}` fails for it.  
In a monorepo, use a template with a package placeholder, like
`{name}/v{version}`; with `v{version}`, two packages at the same version get the
same tag, and the action fails.

## Usage

Pin the action by commit SHA, with the version as a comment.  
This is recommended: a SHA cannot change.

For convenience, the floating tag `@vX` follows the latest stable release of
major version `X`.  
It moves only forward and only by the release process, but it can change.

```yaml
jobs:
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - name: 🛎️ Checkout
        uses: actions/checkout@<SHA> # vX.Y.Z
        with:
          persist-credentials: false

      # Install and bump the versions, for example with "changeset version".

      - name: 🔖 Find Version Bumps
        id: bumps
        uses: simbo-actions/version-bumps@<SHA> # vX.Y.Z
        with:
          tag-format: '{name}/v{version}'

      - name: 📣 Show Tags
        env:
          TAGS: ${{ steps.bumps.outputs.tags }}
        run: echo "Releasing $TAGS"
```

Run it after the bump and before the commit: with the default `base: HEAD`, it
compares the working tree with the last commit.

## Examples

### Bump, Commit, and Tag

```yaml
- name: 🦋 Bump Versions
  run: pnpm exec changeset version

- name: 🔖 Find Version Bumps
  id: bumps
  uses: simbo-actions/version-bumps@<SHA> # vX.Y.Z
  with:
    tag-format: '{name}/v{version}'

- name: ✍️ Commit and Tag
  uses: simbo-actions/signed-commit@<SHA> # vX.Y.Z
  with:
    tags: ${{ steps.bumps.outputs.tags }}
```

### After a Merged Version Commit

When the bump arrives as a commit, for example from a "Version Packages" pull
request, compare with the commit before it.  
The checkout needs that commit:

```yaml
- name: 🛎️ Checkout
  uses: actions/checkout@<SHA> # vX.Y.Z
  with:
    fetch-depth: 2
    persist-credentials: false

- name: 🔖 Find Version Bumps
  id: bumps
  uses: simbo-actions/version-bumps@<SHA> # vX.Y.Z
  with:
    base: HEAD~1
    tag-format: '{name}/v{version}'
    fail-on-none: false

- name: 🚀 Release
  if: steps.bumps.outputs.count != '0'
  env:
    TAGS: ${{ steps.bumps.outputs.tags }}
  run: echo "Releasing $TAGS"
```

### One Job per Package

```yaml
jobs:
  bumps:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    outputs:
      packages: ${{ steps.bumps.outputs.packages }}
    steps:
      # Checkout and bump as above.
      - name: 🔖 Find Version Bumps
        id: bumps
        uses: simbo-actions/version-bumps@<SHA> # vX.Y.Z
        with:
          tag-format: '{name}/v{version}'

  publish:
    needs: bumps
    strategy:
      matrix:
        package: ${{ fromJSON(needs.bumps.outputs.packages) }}
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - name: 📦 Publish
        if: ${{ !matrix.package.private }}
        env:
          PACKAGE_PATH: ${{ matrix.package.path }}
          DIST_TAG:
            ${{ matrix.package.prereleaseId || matrix.package.prerelease &&
            'next' || 'latest' }}
        run: echo "Publishing $PACKAGE_PATH with the dist-tag $DIST_TAG"
```

## Inputs

| Input               | Description                                                                                 | Required | Default      |
| ------------------- | ------------------------------------------------------------------------------------------- | -------- | ------------ |
| `base`              | The Git revision to compare with, for example `HEAD` or `HEAD~1`                            | false    | `HEAD`       |
| `tag-format`        | The tag template with `{name}`, `{slug}`, `{dir}`, and `{version}`                          | false    | `v{version}` |
| `working-directory` | A directory inside the repository; the monorepo root, or else the nearest package, is found | false    | `.`          |
| `include-root`      | Whether the root package of a monorepo counts                                               | false    | `false`      |
| `include-private`   | Whether private packages count                                                              | false    | `true`       |
| `allow-prerelease`  | Whether bumps to a prerelease version are accepted; otherwise they fail                     | false    | `false`      |
| `fail-on-none`      | Whether the action fails if no package is bumped                                            | false    | `true`       |

## Outputs

| Output     | Description                                                  | Example                                    |
| ---------- | ------------------------------------------------------------ | ------------------------------------------ |
| `packages` | The bumped packages as JSON array, sorted by path; see below | `[{"name":"@scope/a",…}]`                  |
| `tags`     | The tags of the bumped packages, separated by spaces         | `@scope/a/v1.1.0 b/v0.1.0`                 |
| `count`    | The number of bumped packages                                | `2`                                        |
| `base-sha` | The commit that `base` resolved to                           | `0123456789abcdef0123456789abcdef01234567` |

Every package in `packages` has these fields:

| Field             | Description                                                                | Example           |
| ----------------- | -------------------------------------------------------------------------- | ----------------- |
| `name`            | The package name                                                           | `@scope/a`        |
| `path`            | The folder relative to the root of the monorepo or package; `.` for a root | `packages/a`      |
| `dir`             | The folder name, the value of `{dir}`; empty for a root package            | `a`               |
| `previousVersion` | The version at the base; `null` for a new package                          | `1.0.0`           |
| `version`         | The version in the working tree                                            | `1.1.0`           |
| `prerelease`      | Whether the version is a prerelease                                        | `false`           |
| `prereleaseId`    | The first prerelease identifier if not numeric; else `null`                | `beta`            |
| `private`         | Whether the package is private                                             | `false`           |
| `tag`             | The tag, built by `tag-format`                                             | `@scope/a/v1.1.0` |

With `fail-on-none: false` and no bump, `packages` is `[]`, `tags` is empty, and
`count` is `0`.

## Token and Permissions

The action needs no token.  
The job needs `contents: read` for the checkout.

## Security

- **No secrets needed:** the action reads only `package.json` and README files
  and the Git history, and has no network access.
- **No code from the repository:** it runs no package manager and no script of
  the checked-out repository.
- **Safe values:** tags are valid Git tag names, and the parts the template uses
  are checked: `{dir}` and `{slug}` contain only lowercase letters, digits, `.`,
  `_`, and `-`. The fields `name`, `path`, and `dir` of `packages` come from the
  repository as they are when the template does not use them. Pass outputs to
  scripts via `env`, never via `${{ }}` inside a script. `prereleaseId` is not
  checked as an npm dist-tag; npm rejects IDs that are valid version ranges.
- **Output:** names, versions, and errors in the job summary are escaped.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify version-bumps-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

- Only `package.json` versions, by SemVer 2.0.0; no other ecosystems.
- Every package needs a `name`, a `version`, a `description`, and a README with
  a title, as `@simbo/monorepo-utils` requires.
- npm, Yarn, and Bun workspaces are found only next to their lockfile; without
  it, the repository is read as a single package.
- Packages are matched by path: a package that moved to another folder counts as
  new, and deleted packages are not reported.
- A `base` other than `HEAD` needs the history in the checkout, for example
  `fetch-depth: 2` for `HEAD~1`.
- The action does not check whether a tag exists or a version is published.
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

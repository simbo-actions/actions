# Parse Release Tag _(GitHub Action)_

A GitHub Action to split a release tag like `v1.2.3` or `@scope/name/v1.2.3`
into version and package by a tag template.

Publish workflows often cut their release tag apart with their own regular
expressions.  
This action does it by a template like `v{version}` or `{name}/v{version}`,
validates every part, and fails instead of guessing.  
It needs no checkout, no token, and no permissions.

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

1. Takes the tag, by default the ref name of the workflow run.  
   Surrounding whitespace and one leading `refs/tags/` are removed.
2. Parses the template in `tag-format` and splits the tag by it.  
   Every way to split the tag is considered; exactly one must have only valid
   parts.
3. Validates the parts:
   - `{version}` is a strict [SemVer 2.0.0](https://semver.org/) version,
     without prefix; a `v` belongs into the template.
   - `{slug}` and `{dir}` contain only lowercase letters, digits, `.`, `_`, and
     `-`, and start with a letter or digit, so they are safe in paths and file
     names.
   - `{name}` is a slug with an optional leading `@scope/`.
   - The tag is a valid Git tag name.
4. Fails on a prerelease, unless `allow-prerelease` is `true`.
5. Sets the outputs and shows the parts in the job summary.

The template syntax and the parser come from the package
[`@simbo/release-tag`](https://npmjs.com/package/@simbo/release-tag).

### Templates

| Placeholder | Value                                       | Example       |
| ----------- | ------------------------------------------- | ------------- |
| `{name}`    | The npm package name with an optional scope | `@scope/name` |
| `{slug}`    | The package name without scope              | `name`        |
| `{dir}`     | The folder name of the package              | `name`        |
| `{version}` | The SemVer version without prefix           | `1.2.3`       |

Everything else in a template is literal text. A template is valid if:

- `{version}` occurs exactly once, every other placeholder at most once;
- literal text separates every two placeholders;
- braces are balanced and every placeholder is known;
- its tags are valid Git tag names.

If a template contains both `{name}` and `{slug}`, the slug must be the name
without scope.

### Ambiguous Tags

Some templates allow more than one reading of a tag.  
With `{dir}-v{version}`, the tag `foo-v1.2.3-v2.0.0` is either the folder `foo`
at version `1.2.3-v2.0.0`, or the folder `foo-v1.2.3` at version `2.0.0`.  
The action fails in that case and lists both readings, instead of picking one.
Use a separator that cannot occur in a version, like `/v` in
`{name}/v{version}`.

## Usage

Pin the action by commit SHA, with the version as a comment.  
This is recommended: a SHA cannot change.

For convenience, the floating tag `@vX` follows the latest stable release of
major version `X`.  
It moves only forward and only by the release process, but it can change.

```yaml
on:
  push:
    tags:
      - 'v*'

jobs:
  publish:
    runs-on: ubuntu-latest
    permissions: {}
    steps:
      - name: 🏷️ Parse Release Tag
        id: tag
        uses: simbo-actions/parse-release-tag@<SHA> # vX.Y.Z

      - name: 📣 Show Version
        env:
          VERSION: ${{ steps.tag.outputs.version }}
        run: echo "Publishing version $VERSION"
```

## Examples

### Monorepo with Scoped Package Names

Tags like `@scope/name/v1.2.3`, one per package:

```yaml
on:
  push:
    tags:
      - '**/v*'

# …

- name: 🏷️ Parse Release Tag
  id: tag
  uses: simbo-actions/parse-release-tag@<SHA> # vX.Y.Z
  with:
    tag-format: '{name}/v{version}'

- name: 📦 Show Package
  env:
    NAME: ${{ steps.tag.outputs.name }}
    SLUG: ${{ steps.tag.outputs.slug }}
    VERSION: ${{ steps.tag.outputs.version }}
  run: echo "Publishing $NAME ($SLUG) at $VERSION"
```

For tags with the folder name, like `my-package/v1.2.3`, use
`tag-format: '{dir}/v{version}'`; the output `dir` holds the folder.

### Manual Runs

A `workflow_dispatch` run has no tag as ref; build the tag from the inputs of
the workflow:

```yaml
on:
  workflow_dispatch:
    inputs:
      version:
        description: The version to publish, like 1.2.3
        required: true

# …

- name: 🏷️ Parse Release Tag
  id: tag
  uses: simbo-actions/parse-release-tag@<SHA> # vX.Y.Z
  with:
    tag: v${{ inputs.version }}
```

### Prereleases and npm Dist-Tags

Accept prereleases and publish them under their channel, like `beta` for
`1.2.3-beta.1`:

```yaml
- name: 🏷️ Parse Release Tag
  id: tag
  uses: simbo-actions/parse-release-tag@<SHA> # vX.Y.Z
  with:
    allow-prerelease: true

- name: 🚀 Publish
  env:
    IS_PRERELEASE: ${{ steps.tag.outputs.is-prerelease }}
    PRERELEASE_ID: ${{ steps.tag.outputs.prerelease-id }}
  run: |
    set -euo pipefail
    dist_tag=latest
    if [[ "$IS_PRERELEASE" == 'true' ]]; then
      dist_tag="${PRERELEASE_ID:-next}"
    fi
    npm publish --tag "$dist_tag"
```

Only a release goes to `latest`.  
A prerelease without a named channel, like `1.2.3-0`, has an empty
`prerelease-id`; the example publishes it as `next`.

npm refuses dist-tags that are valid SemVer ranges, like `v2` or `x`.  
The action does not check that; use channel names like `alpha`, `beta`, `rc`, or
`next` in prerelease versions.

## Inputs

| Input              | Description                                                        | Required | Default                  |
| ------------------ | ------------------------------------------------------------------ | -------- | ------------------------ |
| `tag`              | The tag to parse; a leading `refs/tags/` is removed                | false    | `${{ github.ref_name }}` |
| `tag-format`       | The tag template with `{name}`, `{slug}`, `{dir}`, and `{version}` | false    | `v{version}`             |
| `allow-prerelease` | Accept versions with a prerelease, like `1.2.3-beta.1`             | false    | `false`                  |

## Outputs

All outputs are always set; a part that the tag does not contain is an empty
string.  
The examples are for the tag `@scope/name/v1.2.3-beta.1+sha.5` with
`tag-format: '{name}/v{version}'` and `allow-prerelease: true`.

| Output          | Description                                                             | Example                           |
| --------------- | ----------------------------------------------------------------------- | --------------------------------- |
| `tag`           | The tag without `refs/tags/`                                            | `@scope/name/v1.2.3-beta.1+sha.5` |
| `version`       | The version without prefix                                              | `1.2.3-beta.1+sha.5`              |
| `major`         | The major version                                                       | `1`                               |
| `minor`         | The minor version                                                       | `2`                               |
| `patch`         | The patch version                                                       | `3`                               |
| `prerelease`    | The prerelease identifiers                                              | `beta.1`                          |
| `prerelease-id` | The first prerelease identifier if it is not numeric, for npm dist-tags | `beta`                            |
| `is-prerelease` | Whether the version has a prerelease, `true` or `false`                 | `true`                            |
| `build`         | The build metadata                                                      | `sha.5`                           |
| `name`          | The package name, if the template has `{name}`                          | `@scope/name`                     |
| `slug`          | The package name without scope, from `{slug}` or derived from `{name}`  | `name`                            |
| `dir`           | The folder name, if the template has `{dir}`                            | (empty)                           |

None of the outputs is secret.

## Token and Permissions

- The action needs no token and no permissions; it works with `permissions: {}`.
- It reads no files and needs no checkout.

## Security

- **No access:** the action reads only its inputs and the runner variables
  `GITHUB_REF_TYPE` and `GITHUB_REF_NAME`, the latter only for the error
  message; it reads no files, no event payload, and calls no API.
- **Safe values:** the package parts contain only lowercase letters, digits,
  `.`, `_`, `-`, and one `@scope/` in `name`, so they are safe in paths and file
  names. Still pass outputs to scripts via `env`, never via `${{ }}` inside a
  script.
- **Strict parsing:** invalid, ambiguous, or unexpected tags fail instead of
  falling back to a guess.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify parse-release-tag-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

<!-- cspell:words CalVer -->

- Only SemVer 2.0.0 versions: no CalVer, no versions with four parts, no `v`
  inside `{version}`.
- Package parts only in lowercase, like npm package names; tags with uppercase
  folder names do not match.
- The action does not check that the tag exists, what it points to, or whether
  it is the latest release.
- `prerelease-id` is not checked as an npm dist-tag; npm refuses values that are
  SemVer ranges, like `v2`.
- One template per run.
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

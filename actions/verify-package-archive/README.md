# Verify Package Archive _(GitHub Action)_

A GitHub Action to verify an npm package archive against its SHA256SUMS and the
expected package name and version.

A release workflow packs a package once and publishes exactly these bytes
later.  
Checksums prove that the bytes did not change; they do not prove that the
archive is the package and version you are about to publish, or that it can be
installed outside of its monorepo.  
This action fails unless the archive matches its `SHA256SUMS`, contains the
expected name and version, and has no `workspace:` ranges.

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

1. Checks that `directory` is inside the workspace or the temporary directory of
   the runner.
2. Reads `SHA256SUMS` in `directory`: it must have exactly one line, as
   `sha256sum` writes it, and that line must name the expected archive.
3. Computes the SHA-256 digest of the archive and compares it.
4. Reads only `package/package.json` from the archive, without extracting
   anything, and checks `name` and `version`. Build metadata of the expected
   version, such as `+sha.5`, is ignored, because `pnpm pack` drops it.
5. Fails for a `workspace:` range in `dependencies`, `optionalDependencies`,
   `peerDependencies`, or `devDependencies`.
6. Sets the outputs and writes the package, the archive, and its digest to the
   job summary.

The checks come from
[`@simbo/package-archive`](https://www.npmjs.com/package/@simbo/package-archive).

## Usage

Pin the action by commit SHA, with the version as a comment.  
This is recommended: a SHA cannot change.

For convenience, the floating tag `@vX` follows the latest stable release of
major version `X`.  
It moves only forward and only by the release process, but it can change.

```yaml
- name: 📦 Pack
  run: |
    set -euo pipefail
    mkdir -p "$RUNNER_TEMP/release"
    pnpm pack --pack-destination "$RUNNER_TEMP/release"
    cd "$RUNNER_TEMP/release" && sha256sum -- *.tgz > SHA256SUMS

- name: 🔍 Verify Package Archive
  id: archive
  uses: simbo-actions/verify-package-archive@<SHA> # vX.Y.Z
  with:
    directory: ${{ runner.temp }}/release
    name: '@scope/name'
    version: 1.2.3
```

## Examples

### Publish a Released Archive

Together with
[`parse-release-tag`](https://github.com/simbo-actions/parse-release-tag) and
[`verify-release-assets`](https://github.com/simbo-actions/verify-release-assets),
a publish job checks the bytes of the release and then their content, and
publishes only public packages:

```yaml
- name: 🏷️ Parse Release Tag
  id: tag
  uses: simbo-actions/parse-release-tag@<SHA> # vX.Y.Z
  with:
    tag-format: '{name}/v{version}'

- name: 📥 Download Verified Release Assets
  id: assets
  uses: simbo-actions/verify-release-assets@<SHA> # vX.Y.Z
  with:
    tag: ${{ steps.tag.outputs.tag }}
    assets: '*.tgz'

- name: 🔍 Verify Package Archive
  id: archive
  uses: simbo-actions/verify-package-archive@<SHA> # vX.Y.Z
  with:
    directory: ${{ steps.assets.outputs.directory }}
    name: ${{ steps.tag.outputs.name }}
    version: ${{ steps.tag.outputs.version }}

- name: 🚀 Publish
  if: steps.archive.outputs.private == 'false'
  env:
    ARCHIVE: ${{ steps.archive.outputs.archive }}
  run: pnpm publish "$ARCHIVE" --provenance --access public
```

## Inputs

| Input       | Description                                                                           | Required | Default                   |
| ----------- | ------------------------------------------------------------------------------------- | -------- | ------------------------- |
| `directory` | The directory with the archive and its `SHA256SUMS`                                   | true     |                           |
| `name`      | The expected package name in lowercase, optionally with scope, such as `@scope/name`  | true     |                           |
| `version`   | The expected SemVer version without prefix; build metadata is ignored                 | true     |                           |
| `archive`   | The expected file name of the archive; empty derives it as `pnpm pack` names archives | false    | from `name` and `version` |

- `directory` must exist inside the workspace (`GITHUB_WORKSPACE`) or the
  temporary directory of the runner (`RUNNER_TEMP`), or be one of them; symbolic
  links are resolved. It matches the output `directory` of
  [`verify-release-assets`](https://github.com/simbo-actions/verify-release-assets).
- The default archive name follows `pnpm pack`: `@scope/name` in version `1.2.3`
  becomes `scope-name-1.2.3.tgz`; build metadata is dropped.
- `archive` must be a plain file name ending with `.tgz`, for an archive that
  was renamed after packing.
- `name` and `version` are validated like the outputs of
  [`parse-release-tag`](https://github.com/simbo-actions/parse-release-tag):
  `v1.2.3` is not a version.

## Outputs

| Output    | Description                                                     |
| --------- | --------------------------------------------------------------- |
| `archive` | The absolute path of the archive                                |
| `digest`  | The SHA-256 digest of the archive, lowercase hex                |
| `private` | Whether the packed `package.json` is private, `true` or `false` |
| `name`    | The name in the packed `package.json`                           |
| `version` | The version in the packed `package.json`                        |

## Token and Permissions

None. The action only reads files and calls no API.

## Security

- **Bytes and content:** the digest proves that the archive is the one
  `SHA256SUMS` was written for; the manifest check proves that it is the
  expected package and version.
- **What it does not prove:** whoever can replace both the archive and
  `SHA256SUMS` is not detected. For a release, verify the bytes first with
  [`verify-release-assets`](https://github.com/simbo-actions/verify-release-assets),
  which checks GitHub's digests and the release ID.
- **No extraction:** only `package/package.json` is read from the archive, to
  standard output; no file is written.
- **Paths:** the archive name must be a plain file name, so the archive is
  looked up only in `directory`. Symbolic links in `directory` are followed; do
  not verify a directory that untrusted code could have written.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify verify-package-archive-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

- `SHA256SUMS` must list exactly one archive; a directory with several archives
  is not supported. Its name is fixed to `SHA256SUMS`.
- Only the manifest is checked, not the other files in the archive.
- Build metadata is supported only as `pnpm pack` handles it, by dropping it
  from the version and the file name. `npm pack` keeps it in the version of the
  manifest, so such an archive does not match.
- Archives must have their files under `package/`, as `npm pack` and `pnpm pack`
  write them.
- Needs `tar` on the `PATH`, as on GitHub-hosted runners.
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

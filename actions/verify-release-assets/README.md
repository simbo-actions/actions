# Verify Release Assets _(GitHub Action)_

A GitHub Action to download the assets of a published GitHub release, verified
against GitHub's digests and SHA256SUMS.

Downloading a release asset is easy; knowing that the files are exactly the
assets of the published release of a tag is not.  
A job that publishes a tarball to npm or deploys an archive should use the bytes
that were released, not a rebuild, and not a release that was replaced in the
meantime.  
This action fails unless the release is the one you expect and every file
matches its digest.

## Contents

- [How It Works](#how-it-works)
- [Usage](#usage)
- [Examples](#examples)
- [Inputs](#inputs)
- [Outputs](#outputs)
- [Token and Permissions](#token-and-permissions)
- [Re-Runs and Failures](#re-runs-and-failures)
- [Security](#security)
- [Limitations](#limitations)
- [About Simbo's Actions](#about-simbos-actions)

## How It Works

1. Reads the **published** release of the tag; drafts are never read.
2. Checks the release:
   - it belongs to exactly that tag;
   - it is not a prerelease, unless `allow-prerelease` is set;
   - it has the expected ID. Without `expected-release-id`, a run of a `release`
     event for the same repository and tag is bound to the release that
     triggered it, so a release that was deleted and recreated in the meantime
     fails the run;
   - it is immutable, if `require-immutable` is set.
3. Selects the assets by `assets`; a pattern without a match fails the action
   before anything is downloaded.
4. Downloads the checksums file (`SHA256SUMS`) first and checks that it lists
   every selected asset.
5. Downloads every selected asset through the GitHub API and verifies:
   - its size against the release;
   - its SHA-256 digest against the digest GitHub computed on upload;
   - its SHA-256 digest against the checksums file.
6. On any failure, removes the files it downloaded, so that no unverified file
   stays for a later step.
7. Sets the outputs and writes the release and the verified files to the job
   summary.

## Usage

Pin the action by commit SHA, with the version as a comment.  
This is recommended: a SHA cannot change.

For convenience, the floating tag `@vX` follows the latest stable release of
major version `X`.  
It moves only forward and only by the release process, but it can change.

```yaml
on:
  release:
    types: [published]

jobs:
  publish:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - name: 📥 Download Verified Release Assets
        id: assets
        uses: simbo-actions/verify-release-assets@<SHA> # vX.Y.Z
        with:
          assets: '*.tgz'

      - name: 🚀 Publish
        env:
          DIRECTORY: ${{ steps.assets.outputs.directory }}
        run: npm publish "$DIRECTORY"/*.tgz
```

With the `release` event, the tag and the expected release ID come from the
event; nothing else needs to be configured.

## Examples

### Deploy an Archive of Another Repository

```yaml
- name: 📥 Download Verified Release Assets
  id: assets
  uses: simbo-actions/verify-release-assets@<SHA> # vX.Y.Z
  with:
    token: ${{ steps.app-token.outputs.token }}
    repository: my-org/my-app
    tag: v1.2.3
    assets: my-app-*.tar.gz
    require-immutable: true

- name: 🚀 Deploy
  env:
    FILES: ${{ steps.assets.outputs.files }}
    COMMIT: ${{ steps.assets.outputs.commit }}
  run: ./deploy.sh "$(jq -r '.[0].path' <<< "$FILES")" "$COMMIT"
```

### Manual Run for a Tag

```yaml
on:
  workflow_dispatch:
    inputs:
      tag:
        description: The tag of the release
        required: true

jobs:
  verify:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - name: 📥 Download Verified Release Assets
        uses: simbo-actions/verify-release-assets@<SHA> # vX.Y.Z
        with:
          tag: ${{ inputs.tag }}
          directory: release
```

Without a `release` event, the ID is not checked unless `expected-release-id` is
set; pass it if the workflow knows it, for example from the output `release-id`
of [`staged-release`](https://github.com/simbo-actions/staged-release).

### Also Verify the Release Attestation

For immutable releases, GitHub signs a release attestation with the digest of
every asset. The GitHub CLI verifies it:

```yaml
- name: 🔏 Verify Release Attestation
  env:
    GH_TOKEN: ${{ github.token }}
    TAG: ${{ steps.assets.outputs.tag }}
    DIRECTORY: ${{ steps.assets.outputs.directory }}
  run: |
    set -euo pipefail
    for file in "$DIRECTORY"/*; do
      gh release verify-asset "$TAG" "$file" --repo "$GITHUB_REPOSITORY"
    done
```

## Inputs

| Input                 | Description                                                                                  | Required | Default                    |
| --------------------- | -------------------------------------------------------------------------------------------- | -------- | -------------------------- |
| `token`               | The token for the GitHub API, see [Token and Permissions](#token-and-permissions)            | false    | `${{ github.token }}`      |
| `repository`          | The repository of the release (`owner/repo`)                                                 | false    | `${{ github.repository }}` |
| `tag`                 | The tag of the release; a leading `refs/tags/` is removed                                    | false    | `${{ github.ref_name }}`   |
| `assets`              | The assets to download, one name or glob pattern per line; empty for all assets              | false    |                            |
| `directory`           | The directory to download into; empty for a new directory in `RUNNER_TEMP`                   | false    |                            |
| `checksums-file`      | The asset with the SHA-256 checksums in the format of `sha256sum`; empty turns the check off | false    | `SHA256SUMS`               |
| `allow-prerelease`    | Whether to accept a prerelease                                                               | false    | `false`                    |
| `expected-release-id` | Fail unless the release has this ID; see below for the default                               | false    |                            |
| `require-immutable`   | Whether to fail unless the release is immutable                                              | false    | `false`                    |

- Glob patterns support `*`, `?`, and `[…]`, matched against the asset name.
  Every pattern must match at least one asset.
- `directory` must be inside the workspace (`GITHUB_WORKSPACE`) or the temporary
  directory of the runner (`RUNNER_TEMP`); symbolic links are resolved. A
  missing directory is created; a file with the name of an asset fails the
  action instead of being overwritten.
- The checksums file is always downloaded when the check is on, also if `assets`
  does not match it. It must list every selected asset.
- Without `expected-release-id`, the action uses the ID of the release that
  triggered the workflow, but only for a `release` event whose repository and
  tag are those of `repository` and `tag`. For any other event, repository, or
  tag, the ID is not checked.

## Outputs

| Output       | Description                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `release-id` | The ID of the release                                                                            |
| `tag`        | The tag, without `refs/tags/`                                                                    |
| `url`        | The URL of the release page                                                                      |
| `commit`     | The SHA of the commit the tag points to, annotated tags followed                                 |
| `immutable`  | Whether the release is immutable, `true` or `false`                                              |
| `directory`  | The absolute path of the directory with the files                                                |
| `files`      | The selected assets as JSON: `[{"name": ..., "path": ..., "size": ..., "sha256": ...}]`, by name |

The checksums file is in `directory`, so `sha256sum --check SHA256SUMS` works
there; it is in `files` only if `assets` selects it.

## Token and Permissions

- **Public repositories:** any token works, also `github.token` with
  `permissions: {}`; the token avoids the low rate limit of unauthenticated
  requests.
- **Private repositories:** `contents: read`.  
  For the same repository, `github.token` with `permissions: contents: read`;
  for another private repository, a GitHub App installation token restricted to
  that repository.

The action only reads. The token is sent only to the GitHub API, never to the
host the download redirects to.

## Re-Runs and Failures

- The action changes nothing on GitHub; a failed run can be repeated.
- A run into an existing `directory` fails if a file with the name of an asset
  exists, instead of overwriting it; the default directory is new for every run.
- After a failure, the files the action downloaded are removed again.
- Downloads are tried up to three times on server errors and rate limits; API
  requests that hit a rate limit wait as long as GitHub asks for.
- A re-run of a `release` workflow after the release was deleted and created
  again fails, because the release ID differs. Run the workflow for the new
  release.

## Security

- **Bound to the release:** the release ID of the triggering event, the tag, and
  optionally immutability are checked before anything is downloaded.
- **Two independent digests:** GitHub computes the digest of every asset on
  upload; the checksums file is the publisher's statement made at build time.
  Both must match.
- **What it does not prove:** a publisher who replaces an asset and its
  checksums file together is not detected. Immutable releases prevent that;
  release attestations (`gh release verify-asset`) and build provenance
  (`gh attestation verify`) prove where the files come from.
- **Paths:** asset names and names in the checksums file must be plain file
  names, so no file is written outside of `directory`.
- **Token:** used only for the GitHub API; restrict it to `contents: read`.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify verify-release-assets-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

- Releases are found by tag only; drafts and "latest" are not supported.
- Source code archives (`zipball`, `tarball`) are not downloaded; GitHub creates
  them on request and lists no digest for them.
- Only SHA-256. The checksums file must list plain file names in the format of
  `sha256sum`; escaped names and the BSD format (`--tag`) are not read.
- Assets uploaded before mid-2025 may have no digest in the API; they are
  verified against the checksums file only, with a notice.
- Archives are not extracted.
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

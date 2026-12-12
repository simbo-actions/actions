# Changelog Section _(GitHub Action)_

A GitHub Action to read the release notes of one version from a Markdown
changelog, like Changesets or Keep a Changelog.

Release workflows often cut the notes of a version out of `CHANGELOG.md` with
their own `awk` or `sed` scripts.  
This action does it in one step:

- one rule for the changelogs of the common generators, without configuration;
- exact matching, so that `1.2.3` never returns the notes of `1.2.3-rc.1`;
- a clear failure if the section is missing, empty, or there twice;
- the notes as output and as a file, ready for the release step.

## Contents

- [How It Works](#how-it-works)
- [Usage](#usage)
- [Examples](#examples)
- [Inputs](#inputs)
- [Outputs](#outputs)
- [Version Headings](#version-headings)
- [Token and Permissions](#token-and-permissions)
- [Security](#security)
- [Limitations](#limitations)
- [About Simbo's Actions](#about-simbos-actions)

## How It Works

1. Reads `file` as UTF-8; invalid UTF-8 fails instead of being replaced.
2. Finds the heading of `version`, see [Version Headings](#version-headings).  
   A missing, empty, or duplicate section fails the action.
3. Takes the content up to the next section, without the heading.  
   Blank lines at both ends are removed, line endings become LF, and a block of
   link reference definitions at the end of the changelog is left out.
   Everything else stays as written.
4. Writes the content to a file in a new directory under `RUNNER_TEMP`, so that
   two steps in one job never share a file.
5. Provides the content, the file, the heading, and the version as outputs, and
   shows the release notes in the job summary. On a failure, including an
   invalid input, the job summary shows the error.

The action reads only the changelog: no token, no API, no installed packages.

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
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - name: 🛎️ Checkout
        uses: actions/checkout@<SHA> # vX.Y.Z
        with:
          persist-credentials: false

      - name: 📝 Read Release Notes
        id: notes
        uses: simbo-actions/changelog-section@<SHA> # vX.Y.Z
        with:
          version: ${{ github.ref_name }}

      - name: 🎁 Create Release
        uses: simbo-actions/staged-release@<SHA> # vX.Y.Z
        with:
          token: ${{ github.token }}
          tag: ${{ github.ref_name }}
          body-file: ${{ steps.notes.outputs.body-file }}
```

A leading `v` of the version is ignored, so the tag `v1.2.3` finds the heading
`## 1.2.3` as well as `## v1.2.3`.

## Examples

### Package in a Monorepo

Read the changelog of one package, with the version from a tag like
`my-package/v1.2.3`:

```yaml
- name: 📝 Read Release Notes
  id: notes
  uses: simbo-actions/changelog-section@<SHA> # vX.Y.Z
  with:
    file: packages/my-package/CHANGELOG.md
    version: ${{ steps.tag.outputs.version }}
```

### Unreleased Changes

Show the notes of the next release, for example in a workflow that prepares it:

```yaml
- name: 📝 Read Unreleased Changes
  id: unreleased
  uses: simbo-actions/changelog-section@<SHA> # vX.Y.Z
  with:
    version: Unreleased
```

The action fails if the section is empty; the job summary shows the notes.

### Notes in Another Step

Pass the notes to a script through an environment variable, never through
`${{ }}` inside the script:

```yaml
- name: 📣 Announce Release
  env:
    NOTES: ${{ steps.notes.outputs.body }}
    VERSION: ${{ steps.notes.outputs.version }}
  run: printf 'Released %s\n\n%s\n' "$VERSION" "$NOTES"
```

### Fixed Heading Level

If a changelog uses version-like headings at more than one level for other
purposes, restrict the search to one level:

```yaml
- name: 📝 Read Release Notes
  uses: simbo-actions/changelog-section@<SHA> # vX.Y.Z
  with:
    version: 1.2.3
    heading-level: 2
```

## Inputs

| Input           | Description                                                                       | Required | Default        |
| --------------- | --------------------------------------------------------------------------------- | -------- | -------------- |
| `version`       | The version whose section to read, for example `1.2.3`, `v1.2.3`, or `Unreleased` | true     |                |
| `file`          | The changelog, relative to the workspace                                          | false    | `CHANGELOG.md` |
| `heading-level` | The level of the version headings: `auto` (every level) or `1` to `6`             | false    | `auto`         |

- `version` is a version token such as `1.2.3`, `1.2.3-rc.1`, or `2026.11`, or
  `Unreleased` in any case. A leading `v` is ignored.
- `heading-level` is case-insensitive.

## Outputs

| Output      | Description                                                                    | Example                                       |
| ----------- | ------------------------------------------------------------------------------ | --------------------------------------------- |
| `body`      | The section without its heading, with LF line endings                          | `### Fixed\n\n- Fix a bug.`                   |
| `body-file` | The absolute path of a UTF-8 file with `body` and a final newline              | `/home/runner/work/_temp/changelog-section-…` |
| `heading`   | The heading without `#`                                                        | `[1.2.3] - 2026-01-01`                        |
| `version`   | The version as written in the heading, without brackets or a `Version ` prefix | `1.2.3`, `v1.2.3`, `Unreleased`               |

- `body-file` works directly as `body-file` of
  [`simbo-actions/staged-release`](https://github.com/simbo-actions/staged-release)
  and of other actions that read release notes from a file.
- The outputs are set only on success.

## Version Headings

A version heading is a Markdown heading (`#` to `######`) whose text starts with
the version:

- optionally after `v`, `Version `, or `Release ` in any case;
- optionally as link text or link, like `[1.2.3]` or `[1.2.3](url)`;
- followed by the end of the heading, whitespace, `–`, `—`, `(`, or `:`.

This covers the common generators:

| Generator        | Heading                                                   |
| ---------------- | --------------------------------------------------------- |
| Changesets       | `## 1.2.3`                                                |
| Keep a Changelog | `## [1.2.3] - 2026-01-01`, `## [Unreleased]`              |
| release-please   | `## [1.2.3](https://github.com/…/compare/…) (2026-01-01)` |
| standard-version | `## [1.2.0](…) (2026-01-01)`, patches as `### [1.2.1](…)` |
| git-cliff        | `## [1.2.3](…) - 2026-01-01`                              |
| Plain            | `## v1.2.3`, `## Version 1.2.3`                           |

The version matches exactly: `1.2.3` matches neither `1.2.3-rc.1`,
`1.2.3+build.5`, nor `1.2.30`.

A section ends at the next version heading of any level, or at the next heading
of the same or a higher level.  
Sub-headings like `### Patch Changes` or `### Bug Fixes` stay inside. Patch
releases that standard-version writes one level deeper are handled as well.

Headings in fenced code blocks and HTML comments are content, not headings.
Fences and comments count only at the start of a line, not inside list items or
block quotes.

## Token and Permissions

None.  
The action makes no API requests and takes no token. The job needs
`contents: read` only for its own checkout.

## Security

- **No credentials:** the action needs no token and reads only the changelog.  
  So it also runs safely in pull requests from forks.
- **Outputs:** the release notes come from the checked-out repository. In
  scripts, read them through `env`, never through `${{ }}` inside the script.
- **Files:** the action writes only its own new directory under `RUNNER_TEMP`;
  it never overwrites a file.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify changelog-section-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

- Markdown only, with ATX headings (`## 1.2.3`); setext headings (underlined
  with `===` or `---`) are not recognized.
- Fenced code blocks and HTML comments inside list items or block quotes, such
  as `- <!--`, are not recognized; a version heading in them still counts.
- The version must be the first word of the heading, after an optional prefix or
  link; headings like `## 2026-01-01 – 1.2.3` or `## my-package@1.2.3` are not
  recognized.
- Links are not rewritten: reference-style links whose definitions are elsewhere
  in the changelog may not resolve in the release.
- One version per step; use several steps for several versions.
- Outputs are limited by GitHub; for large sections, use `body-file` instead of
  `body`.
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

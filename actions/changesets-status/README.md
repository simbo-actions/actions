# Changesets Status _(GitHub Action)_

A GitHub Action to check whether changesets are present and valid, and what they
release, with the rules of Changesets.

[Changesets](https://github.com/changesets/changesets) records planned releases
as Markdown files in `.changeset/`.  
This action reads them the way the Changesets CLI does and answers three
questions: are there changesets, are they valid, and would applying them release
a package?  
It needs no installed dependencies and no Changesets CLI: the rules of
Changesets are bundled, and only the files and the Git history of the repository
are read.

To check whether a pull request needs a changeset and has one, use
[`simbo-actions/changesets-required`](https://github.com/simbo-actions/changesets-required).

## Contents

- [How It Works](#how-it-works)
- [Usage](#usage)
- [Examples](#examples)
- [Inputs](#inputs)
- [Outputs](#outputs)
- [What Counts](#what-counts)
- [Token and Permissions](#token-and-permissions)
- [Security](#security)
- [Limitations](#limitations)
- [About Simbo's Actions](#about-simbos-actions)

## How It Works

1. Finds the root with `.changeset/` from `working-directory`, reads the
   packages of the workspace, `.changeset/config.json`, and
   `.changeset/pre.json` in pre mode.
2. Reads and parses all changesets, and assembles their release plan, as
   `changeset status` does.  
   Unlike the CLI, it collects every problem instead of stopping at the first.
3. With `since`, counts only the changesets added or changed since the merge
   base of `HEAD` and that ref, which is what a pull request adds.  
   Problems are still checked for all changesets, because one broken file breaks
   the release.
4. Sets the outputs, annotates every problem on its file, and writes the
   changesets, the releases, and the problems to the job summary.
5. Fails if there is a problem, unless `fail-on-problems` is `false`.

## Usage

Pin the action by commit SHA, with the version as a comment.  
This is recommended: a SHA cannot change.

For convenience, the floating tag `@vX` follows the latest stable release of
major version `X`.  
It moves only forward and only by the release process, but it can change.

```yaml
jobs:
  changesets:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - name: 🛎️ Checkout
        uses: actions/checkout@<SHA> # vX.Y.Z
        with:
          fetch-depth: 0
          persist-credentials: false

      - name: 🦋 Check Changesets
        id: changesets
        uses: simbo-actions/changesets-status@<SHA> # vX.Y.Z
```

Run it right after the checkout: it reads the working tree, not `HEAD`.

## Examples

### Pull Requests

Check the changesets that a pull request adds, and fail on any invalid
changeset:

```yaml
- name: 🦋 Check Changesets
  uses: simbo-actions/changesets-status@<SHA> # vX.Y.Z
  with:
    since: origin/${{ github.base_ref }}
```

Compare with the base branch as checked out, `origin/<base branch>`, not with
`github.event.pull_request.base.sha`: that is the base at the time of the event.
If the base branch moved since then, for example when a workflow is re-run, the
changesets merged to it in the meantime would count as added by the pull
request.

Together with `changesets-required`, a pull request check needs no script:

```yaml
- name: 🦋 Check Changesets
  uses: simbo-actions/changesets-status@<SHA> # vX.Y.Z
  with:
    since: origin/${{ github.base_ref }}

- name: 📝 Require Changeset
  uses: simbo-actions/changesets-required@<SHA> # vX.Y.Z
```

### Pending Changesets Before a Release

On the default branch, `pending` lists the changesets that the next
`changeset version` would consume.  
Unlike a search for `.changeset/*.md`, it leaves out `README.md` and changesets
that only name ignored packages, which `changeset version` never consumes.

```yaml
- name: 🦋 Check Changesets
  id: changesets
  uses: simbo-actions/changesets-status@<SHA> # vX.Y.Z

- name: 🚀 Release
  if: steps.changesets.outputs.pending != '[]'
  run: pnpm exec changeset version
```

### Report Without Failing

```yaml
- name: 🦋 Check Changesets
  id: changesets
  uses: simbo-actions/changesets-status@<SHA> # vX.Y.Z
  with:
    fail-on-problems: false

- name: 📣 Show Releases
  env:
    RELEASES: ${{ steps.changesets.outputs.releases }}
  run: echo "$RELEASES" | jq -r '.[] | "\(.name): \(.oldVersion) → \(.newVersion)"'
```

## Inputs

| Input               | Description                                                                                           | Required | Default |
| ------------------- | ----------------------------------------------------------------------------------------------------- | -------- | ------- |
| `working-directory` | A directory inside the repository; the root with `.changeset/` is found from there                    | false    | `.`     |
| `since`             | A Git ref; only changesets added or changed since the merge base of `HEAD` and this ref count         | false    |         |
| `fail-on-problems`  | Whether a problem with a changeset, `config.json`, or `pre.json` fails the action; otherwise it warns | false    | `true`  |

## Outputs

| Output      | Description                                                                  | Example                                                                        |
| ----------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `present`   | Whether there are changesets; with `since`, only those added or changed      | `true`                                                                         |
| `valid`     | Whether there is no problem                                                  | `true`                                                                         |
| `releasing` | Whether applying the changesets would release at least one package           | `true`                                                                         |
| `files`     | The changeset files, relative to the root, as JSON array                     | `[".changeset/brave-cats-dance.md"]`                                           |
| `problems`  | The problems as JSON array of `{ file, message }`; `file` is missing if none | `[]`                                                                           |
| `releases`  | The packages to release as JSON array                                        | `[{"name":"my-pkg","type":"minor","oldVersion":"1.0.0","newVersion":"1.1.0"}]` |
| `pending`   | The changeset files that `changeset version` would consume, as JSON array    | `[".changeset/brave-cats-dance.md"]`                                           |

`files` includes invalid changesets; `releases`, `releasing`, and `pending`
cover only valid ones.  
Without a valid `.changeset/config.json`, nothing is planned.

## What Counts

The rules are those of the libraries of `@changesets/cli` 3, bundled through
[`@simbo/changesets-utils`](https://www.npmjs.com/package/@simbo/changesets-utils).
They read the configuration of Changesets 3, and of Changesets 2 with the
`$schema` of `@changesets/config` 3.

- **Changesets** are Markdown files in `.changeset/` and `.changeset/pre/`,
  except dotfiles, `README.md` in any case, `AGENTS.md`, `CLAUDE.md`, and
  `GEMINI.md`.
- **Problems** are parse errors (an empty file, missing front matter, invalid
  YAML, an unknown version type), release plan errors (a package that is not in
  the workspace, a mixed changeset of ignored and other packages), and invalid
  `config.json` or `pre.json`.  
  Every problem breaks `changeset version`, so there is one switch for all of
  them.
- **An empty changeset** (`---` twice) is valid and releases nothing, but it is
  pending, because `changeset version` deletes it.
- **Ignored packages** and private packages without `privatePackages.version`
  are not released; changesets that name them stay and are not pending.
- **Pre mode:** the changesets of earlier pre releases are left out of the plan.

## Token and Permissions

The action needs no token.  
The job needs `contents: read` for the checkout.

## Security

- **No secrets needed:** the action reads only files and the Git history and has
  no network access.  
  So it also runs safely in pull requests from forks.
- **No code from the repository:** Changesets' rules are bundled; the action
  installs and runs nothing from the checked-out repository, not even a
  Changesets changelog generator.
- **Output:** file names and messages in the job summary are escaped.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify changesets-status-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

- The action does not version or release; it only reports what
  `changeset version` would do.
- With `since`, the history must contain the merge base: check out with
  `fetch-depth: 0`. A shallow clone without it fails with a clear message.
- It reads the working tree: changes made by earlier steps count.
- The rules follow the bundled Changesets libraries; a newer Changesets CLI in
  the repository may differ until the action is updated.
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

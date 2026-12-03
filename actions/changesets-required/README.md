# Changesets Required _(GitHub Action)_

A GitHub Action to check whether a change needs a changeset and has one, with
the rules of Changesets.

[Changesets](https://github.com/changesets/changesets) records planned releases
as Markdown files in `.changeset/`.  
This action decides, like `changeset status`, which changed packages need a
changeset, checks whether the pull request adds one, and fails with a message
that names the packages and files if it is missing.  
It needs no installed dependencies and no Changesets CLI: the rules of
Changesets are bundled, and only the files and the Git history of the repository
are read.

To check that all changesets are valid, and what they release, use
[`simbo-actions/changesets-status`](https://github.com/simbo-actions/changesets-status).

## Contents

- [How It Works](#how-it-works)
- [Usage](#usage)
- [Examples](#examples)
- [Inputs](#inputs)
- [Outputs](#outputs)
- [What Requires a Changeset](#what-requires-a-changeset)
- [Token and Permissions](#token-and-permissions)
- [Security](#security)
- [Limitations](#limitations)
- [About Simbo's Actions](#about-simbos-actions)

## How It Works

1. Compares the working tree with the merge base of `HEAD` and `base`, by
   default `origin/<base branch>` of a pull request, or the base of a merge
   group.
2. Finds the changed packages that Changesets would version, with the files that
   make them count as changed: the rule of `changeset status`, with
   `changedFilePatterns`, `ignore`, and `privatePackages` of
   `.changeset/config.json`.
3. Decides whether a changeset is required:
   - not if the pull request is exempt by its author or a label;
   - always with `require: always`;
   - otherwise if at least one package changed.
4. Checks the changesets added or changed since the merge base.  
   The requirement is satisfied if they release at least one package, or, with
   `allow-empty`, if at least one valid changeset is added.
5. Sets the outputs, writes the packages and changesets to the job summary, and
   fails with one message if a required changeset is missing, unless
   `fail-on-unsatisfied` is `false`.

## Usage

Pin the action by commit SHA, with the version as a comment.  
This is recommended: a SHA cannot change.

For convenience, the floating tag `@vX` follows the latest stable release of
major version `X`.  
It moves only forward and only by the release process, but it can change.

```yaml
on:
  pull_request:
    # "labeled" and "unlabeled" let "exempt-labels" take effect without a push.
    types: [opened, synchronize, reopened, labeled, unlabeled]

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

      - name: 📝 Require Changeset
        uses: simbo-actions/changesets-required@<SHA> # vX.Y.Z
```

Run it right after the checkout: it reads the working tree, not `HEAD`.

## Examples

### Together With `changesets-status`

`changesets-status` fails on invalid changesets and annotates them;
`changesets-required` fails if a needed changeset is missing.  
Together they check a pull request without a script:

```yaml
- name: 🦋 Check Changesets
  uses: simbo-actions/changesets-status@<SHA> # vX.Y.Z
  with:
    since: origin/${{ github.base_ref }}

- name: 📝 Require Changeset
  uses: simbo-actions/changesets-required@<SHA> # vX.Y.Z
```

### A Changeset for Every Pull Request

```yaml
- name: 📝 Require Changeset
  uses: simbo-actions/changesets-required@<SHA> # vX.Y.Z
  with:
    require: always
```

### Exemptions by Author and Label

```yaml
- name: 📝 Require Changeset
  uses: simbo-actions/changesets-required@<SHA> # vX.Y.Z
  with:
    exempt-authors: |
      dependabot[bot]
      renovate[bot]
    exempt-labels: no-release
```

### Empty Changesets

Some teams add an empty changeset (`changeset --empty`) to state that a change
needs no release.  
Allow it explicitly:

```yaml
- name: 📝 Require Changeset
  uses: simbo-actions/changesets-required@<SHA> # vX.Y.Z
  with:
    allow-empty: true
```

### Outside Pull Requests

Compare a branch with another ref, and only report:

```yaml
- name: 📝 Check Changeset
  id: required
  uses: simbo-actions/changesets-required@<SHA> # vX.Y.Z
  with:
    base: origin/main
    fail-on-unsatisfied: false

- name: 📣 Show Changed Packages
  env:
    FILES: ${{ steps.required.outputs.triggering-files }}
  run: echo "$FILES" | jq .
```

## Inputs

| Input                 | Description                                                                                     | Required | Default                |
| --------------------- | ----------------------------------------------------------------------------------------------- | -------- | ---------------------- |
| `working-directory`   | A directory inside the repository; the root with `.changeset/` is found from there              | false    | `.`                    |
| `base`                | The ref to compare with; required outside pull requests and merge groups                        | false    | `origin/<base branch>` |
| `require`             | `changed-packages` if versioned packages changed, `always` for every change                     | false    | `changed-packages`     |
| `exempt-authors`      | Pull request authors that need no changeset, one per line; author and actor must both be listed | false    | `dependabot[bot]`      |
| `exempt-labels`       | Pull request labels that exempt a pull request, one per line                                    | false    |                        |
| `allow-empty`         | Whether an added changeset that releases no package satisfies the requirement                   | false    | `false`                |
| `fail-on-unsatisfied` | Whether a required but missing changeset fails the action; otherwise it warns                   | false    | `true`                 |

## Outputs

| Output             | Description                                                                               | Example                              |
| ------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------ |
| `required`         | Whether a changeset is required                                                           | `true`                               |
| `satisfied`        | Whether no changeset is required or one is added that satisfies the requirement           | `true`                               |
| `reason`           | Why: `changed-packages`, `always`, `no-changed-packages`, `exempt-author`, `exempt-label` | `changed-packages`                   |
| `packages`         | The changed packages that Changesets would version, as JSON array                         | `["my-pkg"]`                         |
| `triggering-files` | Their changed files, as JSON object from package name to paths                            | `{"my-pkg":["src/index.ts"]}`        |
| `added-files`      | The valid changeset files added or changed since the base, as JSON array                  | `[".changeset/brave-cats-dance.md"]` |

`packages` and `triggering-files` are set also when a pull request is exempt.

## What Requires a Changeset

The rules are those of the libraries of `@changesets/cli` 3, bundled through
[`@simbo/changesets-utils`](https://www.npmjs.com/package/@simbo/changesets-utils).

- **Changed packages** are those with changes between the merge base and the
  working tree in files that match `changedFilePatterns` of
  `.changeset/config.json`, by default `["**"]`.  
  Untracked files do not count, as in `changeset status`.
- **Never counted:** dotfiles such as `.github/**` (the default pattern `**`
  does not match them), root files of a monorepo (they belong to no package),
  packages in `ignore`, and private packages without `privatePackages.version`.
- **Tooling paths** of a package are excluded with negations, for example in a
  single package repository:

  ```json
  {
    "changedFilePatterns": ["**", "!**/*.test.ts", "!scripts/**"]
  }
  ```

  The patterns apply in order, so a later positive pattern includes a path
  again.  
  Every path that the patterns do not exclude counts, also `package.json` and
  lockfiles: a dependency update can change what users receive.

- **Base:** without `base`, a pull request is compared with
  `origin/<base branch>`, the base branch as the checkout merged it.  
  The base SHA of the event is not used: it is the base at the time of the
  event, and changes merged to the base branch since then, for example before a
  re-run, would count as part of the pull request.  
  A merge group (`merge_group`) is compared with its base SHA.
- **Added changesets** are those added or changed since the merge base;
  changesets already on the base and untracked changesets do not count.  
  Changing a changeset that is already pending counts as well, as in
  `changeset status --since`: a pull request that only extends or edits a
  pending changeset satisfies the requirement, if that changeset releases a
  package.  
  Invalid changesets never count; `changesets-status` reports them.
- **Releasing:** a changeset releases nothing if it is empty, names only the
  version type `none`, or only ignored or skipped private packages.  
  Such changesets satisfy the requirement only with `allow-empty`.
- **Exempt authors:** both the pull request author and the actor of the run must
  be listed.  
  The author alone would exempt a bot's pull request that someone else changed;
  the actor alone would exempt a person's pull request that a bot updated.

## Token and Permissions

The action needs no token.  
The job needs `contents: read` for the checkout.

## Security

- **No secrets needed:** the action reads only files, the Git history, and the
  event of the run, and has no network access.  
  So it also runs safely in pull requests from forks.
- **No code from the repository:** Changesets' rules are bundled; the action
  installs and runs nothing from the checked-out repository.
- **Exemptions:** labels can be set by anyone with triage access to the
  repository; use `exempt-labels` only if that is acceptable.
- **Output:** file and package names in the job summary are escaped.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify changesets-required-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

- The history must contain the merge base: check out with `fetch-depth: 0`. A
  shallow clone without it fails with a clear message.
- It reads the working tree: changes made by earlier steps count.
- It does not check whether every changed package is released, only whether the
  added changesets release anything.
- Workspaces are detected with
  [`@manypkg/get-packages`](https://github.com/Thinkmill/manypkg); npm
  workspaces need a `package-lock.json`.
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

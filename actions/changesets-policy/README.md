# Changesets Policy _(GitHub Action)_

A GitHub Action to enforce a policy for changesets: valid, added when required,
and never released twice.

[Changesets](https://github.com/changesets/changesets) records planned releases
as Markdown files in `.changeset/`.  
This action is one gate for pull requests, merge groups, and pushes: it checks
that all changesets are valid, that a change which needs a changeset adds one,
that no changeset comes back after a release consumed it, and that a pull
request to a released branch, such as `main`, does not merge on top of an
unreleased one.  
Every rule can be adjusted or turned off; violations fail with annotations and
one job summary.  
It needs no installed dependencies and no Changesets CLI: the rules of
Changesets are bundled, and only the files and the Git history of the repository
are read.

For a single part of this, use
[`simbo-actions/changesets-required`](https://github.com/simbo-actions/changesets-required)
(only the requirement) or
[`simbo-actions/changesets-status`](https://github.com/simbo-actions/changesets-status)
(what the changesets release).

## Contents

- [How It Works](#how-it-works)
- [Usage](#usage)
- [Examples](#examples)
- [Inputs](#inputs)
- [Outputs](#outputs)
- [Rules](#rules)
- [Token and Permissions](#token-and-permissions)
- [Security](#security)
- [Limitations](#limitations)
- [About Simbo's Actions](#about-simbos-actions)

## How It Works

1. Finds the base: `base`, or else `origin/<base branch>` of a pull request or
   the base SHA of a merge group. Other events, such as a push, have no base.
2. Reads all changesets and checks them, `.changeset/config.json`, and
   `.changeset/pre.json`; with a base, it also tells apart the changesets added
   since the merge base and those that exist on the base and are changed.
3. Finds consumed changesets: with a base, added changesets that were deleted
   with the same content in the history of the base, as `changeset version`
   does; without a base, pending changesets that were deleted with the same
   content in the history of `HEAD`; in pre mode also those that
   `.changeset/pre.json` lists.
4. With a base, decides whether a changeset is required, with the exemptions
   first and then the rule of `changeset status`, and whether a valid,
   unconsumed, added changeset satisfies it.
5. If the base branch matches `released-branches`, reads the changesets of the
   base and of `HEAD`, and finds the pending changesets of the base that are
   still pending at `HEAD`, or that `HEAD` removes without changing the versions
   of their packages.

Steps 3 to 5 run in parallel. 6. Sets the outputs, annotates every violation,
writes the job summary, and fails if there is a violation, unless
`fail-on-violations` is `false`.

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
  push:
    branches: [main]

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

      - name: 🛡️ Check Changesets
        uses: simbo-actions/changesets-policy@<SHA> # vX.Y.Z
```

Run it right after the checkout: it reads the working tree, not `HEAD`.

## Examples

### Release Every Merge on Its Own

A pull request to `main` needs a changeset for every change and merges only on
top of a released `main`.  
On a push to `main`, the same step decides whether to release:

```yaml
- name: 🛡️ Check Changesets
  id: changesets
  uses: simbo-actions/changesets-policy@<SHA> # vX.Y.Z
  with:
    require: always

- name: 🚀 Dispatch Release
  if: github.event_name == 'push' && steps.changesets.outputs.pending != '[]'
  run: echo 'Release the pending changesets.'
```

### Several Released Branches

```yaml
- name: 🛡️ Check Changesets
  uses: simbo-actions/changesets-policy@<SHA> # vX.Y.Z
  with:
    released-branches: |
      main
      release/*
```

`released-branches: ''` turns the rule off.

### A Lenient Policy

Count empty changesets and changed ones, and only report violations, for example
while a repository adopts the policy:

```yaml
- name: 🛡️ Check Changesets
  uses: simbo-actions/changesets-policy@<SHA> # vX.Y.Z
  with:
    allow-empty: true
    allow-changed: true
    fail-on-violations: false
```

### Exemptions by Author and Label

```yaml
- name: 🛡️ Check Changesets
  uses: simbo-actions/changesets-policy@<SHA> # vX.Y.Z
  with:
    exempt-authors: |
      dependabot[bot]
      renovate[bot]
    exempt-labels: no-release
```

Exemptions apply only to the requirement; the other rules still hold.

## Inputs

| Input                | Description                                                                                     | Required | Default                |
| -------------------- | ----------------------------------------------------------------------------------------------- | -------- | ---------------------- |
| `working-directory`  | A directory inside the repository; the root with `.changeset/` is found from there              | false    | `.`                    |
| `base`               | The ref to compare with; without one, only validity and consumed changesets are checked         | false    | `origin/<base branch>` |
| `require`            | `changed-packages` if versioned packages changed, `always` for every change, `never`            | false    | `changed-packages`     |
| `exempt-authors`     | Pull request authors that need no changeset, one per line; author and actor must both be listed | false    | `dependabot[bot]`      |
| `exempt-labels`      | Pull request labels that exempt a pull request, one per line                                    | false    |                        |
| `allow-empty`        | Whether an added changeset that releases no package satisfies the requirement                   | false    | `false`                |
| `allow-changed`      | Whether a changeset of the base that is only changed satisfies the requirement                  | false    | `false`                |
| `forbid-consumed`    | Whether changesets that a release consumed already are violations                               | false    | `true`                 |
| `consumed-match`     | How a consumed changeset is recognized: `contents` by path and contents, `path` by path alone   | false    | `contents`             |
| `released-branches`  | Base branches that must have no unreleased changesets, one pattern per line; empty to turn off  | false    | the default branch     |
| `fail-on-violations` | Whether a violation fails the action; otherwise it warns                                        | false    | `true`                 |

## Outputs

| Output                  | Description                                                                                                                          | Example                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| `passed`                | Whether the policy has no violations                                                                                                 | `true`                                 |
| `violations`            | The violations as JSON array with `rule`, `message`, and `file` (if any)                                                             | `[{"rule":"missing","message":"…"}]`   |
| `valid`                 | Whether all changesets and the configuration are valid                                                                               | `true`                                 |
| `required`              | Whether a changeset is required; always `false` without a base                                                                       | `true`                                 |
| `satisfied`             | Whether no changeset is required or one is added that satisfies the requirement                                                      | `true`                                 |
| `reason`                | Why a changeset is required or not, see [Rules](#rules)                                                                              | `changed-packages`                     |
| `packages`              | The changed packages that Changesets would version, as JSON array; empty without a base, with `require: never`, or with an exemption | `["my-pkg"]`                           |
| `added-files`           | The changeset files added since the base, as JSON array; without a base, all                                                         | `[".changeset/brave-cats-dance.md"]`   |
| `changed-files`         | The changeset files that exist on the base and are changed, as JSON array                                                            | `[]`                                   |
| `consumed-checked`      | Whether consumed changesets were looked for; `false` with `forbid-consumed: false`                                                   | `true`                                 |
| `consumed-files`        | The changeset files that a release consumed already, as JSON array; empty if not checked                                             | `[]`                                   |
| `releases`              | The packages the changesets release, with `name`, `type`, `oldVersion`, and `newVersion`                                             | `[{"name":"my-pkg","type":"minor",…}]` |
| `unreleased-base-files` | The pending changeset files of the base that are still pending, as JSON array; empty if the base is not checked                      | `[".changeset/old-fix.md"]`            |
| `dropped-base-files`    | The pending changeset files of the base that are removed without a version change, as JSON array; empty if the base is not checked   | `[]`                                   |
| `pending`               | The changeset files that `changeset version` would consume; with a base, those added or changed                                      | `[".changeset/brave-cats-dance.md"]`   |

The rules of `violations` are `invalid`, `missing`, `consumed`, and
`unreleased-base`.  
The reasons are `changed-packages`, `always`, `never`, `no-changed-packages`,
`exempt-author`, `exempt-label`, and `no-base`.

## Rules

The rules of Changesets are those of the libraries of `@changesets/cli` 3,
bundled through
[`@simbo/changesets-utils`](https://www.npmjs.com/package/@simbo/changesets-utils).

- **Valid:** every changeset, `.changeset/config.json`, and
  `.changeset/pre.json` must be valid, also those already on the base: invalid
  changesets would fail `changeset version`.  
  This rule cannot be turned off.
- **Required:** with a base, packages count as changed as in `changeset status`:
  changes between the merge base and the working tree in files that match
  `changedFilePatterns`, without dotfiles, root files of a monorepo, ignored
  packages, and private packages without `privatePackages.version`.  
  `require: always` requires a changeset for every change, `require: never` for
  none.
- **Satisfied:** only added changesets count, not those already on the base that
  are only changed, unless `allow-changed`: editing a pending changeset of a
  stacked branch does not describe a new change.  
  Invalid and consumed changesets never count. A changeset that releases no
  package, such as an empty one, counts only with `allow-empty`.
- **Not consumed:** an added changeset that was deleted with the same path and
  content in the history of the base was released already; it comes back, for
  example, when a stacked branch merges or is rebased after the branch below it
  was released.  
  Releasing it again would repeat its changes in the changelog.  
  A changeset that only the branch itself deleted and added again is not
  consumed, nor a new changeset that reuses the name of a released one with
  another text.  
  With `consumed-match: path`, the path alone decides: a text changed after the
  release is recognized too, but every reused name counts as consumed. Without a
  base, the pending changesets are checked against the history of `HEAD`.
- **Released base:** a pull request or merge group to a branch in
  `released-branches` must not merge on top of unreleased changesets: the last
  merge is then not released yet, and both would be released together.  
  The check passes once the branch is updated after the release.  
  A pull request that releases the unreleased changesets passes, such as a
  version pull request of Changesets: it removes them, or lists them in
  `.changeset/pre.json` in pre mode, and changes the versions of their packages.
  A pull request that removes them without a version change fails, as their
  changes would be missing from the changelog, unless it removes their packages
  too.  
  If the base or the branch has invalid changesets, the base is not checked, so
  that a pull request can fix them; the rule "Valid" reports them, and the job
  summary shows the rule as not checked.  
  The base branch is the branch of `base` if it names one: a remote-tracking
  branch of any remote (`<remote>/<branch>`, `refs/remotes/<remote>/<branch>`)
  or `refs/heads/<branch>`; otherwise, such as for a commit SHA, it is the base
  branch of the pull request or merge group. Other events, such as a push, have
  no base branch, so the rule is not checked there, even with `base`.  
  In patterns, `*` matches within a path segment and `**` across segments.  
  In a merge queue, the base of a merge group contains the groups before it, so
  only the first group passes while a group before it is not released: the rule
  merges one release at a time. Set `released-branches: ''` for `merge_group`
  events, or limit the queue to one group, if that is not wanted.
- **Exemptions:** both the pull request author and the actor of the run must be
  listed in `exempt-authors`; exemptions apply only to the requirement. With
  `require: never` or an exemption, the changed packages are not read, so the
  job summary does not list them.  
  A version pull request changes package versions without a changeset; exempt
  its author, such as the bot that opens it, or give it an exempt label.

## Token and Permissions

The action needs no token.  
The job needs `contents: read` for the checkout.

## Security

- **No secrets needed:** the action reads only files, the Git history, and the
  event of the run, and has no network access.  
  So it also runs safely in pull requests from forks.
- **No code from the repository:** Changesets' rules are bundled; the action
  installs and runs nothing from the checked-out repository.
- **Temporary worktree:** to read the base, the action adds a detached Git
  worktree in a temporary directory and removes it again.
- **Exemptions:** labels can be set by anyone with triage access to the
  repository; use `exempt-labels` only if that is acceptable.
- **Output:** file and package names in the job summary are escaped.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify changesets-policy-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

- The history must contain the merge base and the releases: check out with
  `fetch-depth: 0`. A shallow clone without the merge base fails with a clear
  message.
- It reads the working tree: changes made by earlier steps count.
- Consumed changesets are found by their path and contents: a changeset that
  comes back under a new name, or with a text changed after the release, is not
  recognized; `consumed-match: path` recognizes changed texts but reports every
  reused name.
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

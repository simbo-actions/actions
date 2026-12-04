# Platform Check _(GitHub Action)_

A GitHub Action to check whether Node.js and ECMAScript targets are still
current, with findings tracked in an issue.

Node.js release lines reach their end of life, and browsers gain features that
become Baseline Widely Available.  
This action runs
[`@simbo/platform-check`](https://www.npmjs.com/package/@simbo/platform-check)
on a schedule. It checks `engines.node`, `@types/node`, `.nvmrc`, and the `lib`
and `target` of the TypeScript configurations against the maintained Node.js
release lines and Baseline Widely Available browsers. It also reports how old
the compatibility data is.

Findings open an issue, which is updated on later runs and closed once
everything is current.

## Contents

- [How It Works](#how-it-works)
- [Requirements](#requirements)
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

1. Finds the root to check from `working-directory`: the monorepo root if there
   is one, else the nearest directory with a `package.json`.
2. Loads `platform-check.config.yml` or `platform-check.config.yaml` from the
   root, or the file given in `config`; without one, it uses the defaults.
3. Runs the platform check.  
   It fetches the Node.js release schedule and data from the npm registry, and
   reads `package.json`, `.nvmrc`, and the TypeScript configurations of the
   repository.  
   TypeScript and the data packages come from the repository root, so the result
   is the same as with the CLI there.  
   Default presets that neither the root nor a workspace can resolve are skipped
   and listed in the report; presets in the configuration must resolve.
4. Writes the report to the job summary and the outputs.
5. Updates the issue, unless `issue` is `false`:
   - **Findings, no open issue:** creates the issue with the report.
   - **Findings, open issue:** replaces its description with the current report
     and adds a comment with the date.
   - **Everything current, open issue:** adds a comment and closes it.
6. Fails if the check fails, for example without network access or with an
   invalid configuration; the issue then stays unchanged.  
   Findings fail the action only with `fail-on-findings: true`.

The action finds its open issue by the exact title (`issue-title`) and the
author (`issue-author`), and by `issue-label` if one is set.  
If several open issues match, it uses the oldest.

## Requirements

The check reads the repository as it is installed, so the job needs:

- a checkout of the repository;
- Node.js and the dependencies installed, for example with `npm ci` or
  `pnpm install --frozen-lockfile`;
- these packages installed at the root, for example as `devDependencies` of the
  root `package.json`:

  | Package                    | Version | Needed for                                  |
  | -------------------------- | ------- | ------------------------------------------- |
  | `typescript`               | `^6`    | always                                      |
  | `@mdn/browser-compat-data` | `^8`    | every TypeScript target                     |
  | `web-features`             | `^3`    | `browser` and `universal` environments only |

A repository for Node.js only needs no `web-features`; limit its `presets` to
the `node` environment, or the default presets for `browser` and `universal` are
checked if a workspace resolves them.

If a needed package is missing or has another major version, the check fails
with a message that names the package and the version it needs; the issue stays
unchanged.

TypeScript decides which ECMAScript libs exist; the data packages decide which
features are available in Node.js and Baseline Widely Available.  
The repository keeps them current with its own dependency updates; the check
reports them when they get old.

Nothing needs to be built: the action contains the platform check itself.

## Usage

Pin the action by commit SHA, with the version as a comment.  
This is recommended: a SHA cannot change.

For convenience, the floating tag `@vX` follows the latest stable release of
major version `X`.  
It moves only forward and only by the release process, but it can change.

The check works with data that changes over time and needs network access, so it
runs on a schedule rather than in pull requests:

```yaml
name: 🧭 Platform Check

on:
  schedule:
    - cron: '0 6 2 * *'
  workflow_dispatch:

permissions: {}

# One run at a time, so that two runs never create two issues.
concurrency:
  group: platform-check
  cancel-in-progress: false

jobs:
  platform-check:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      issues: write
    steps:
      - name: 📥 Checkout
        uses: actions/checkout@<SHA> # vX.Y.Z
        with:
          persist-credentials: false

      - name: 🟢 Setup Node.js
        uses: actions/setup-node@<SHA> # vX.Y.Z
        with:
          node-version-file: .nvmrc

      - name: 📦 Install Dependencies
        run: npm ci

      - name: 🧭 Check Platform Targets
        uses: simbo-actions/platform-check@<SHA> # vX.Y.Z
```

## Examples

### pnpm Monorepo With a Runbook

```yaml
steps:
  - name: 📥 Checkout
    uses: actions/checkout@<SHA> # vX.Y.Z
    with:
      persist-credentials: false

  - name: 📦 Setup pnpm
    uses: pnpm/action-setup@<SHA> # vX.Y.Z

  - name: 🟢 Setup Node.js
    uses: actions/setup-node@<SHA> # vX.Y.Z
    with:
      node-version-file: .nvmrc
      cache: pnpm

  - name: 📦 Install Dependencies
    run: pnpm install --frozen-lockfile

  - name: 🧭 Check Platform Targets
    uses: simbo-actions/platform-check@<SHA> # vX.Y.Z
    with:
      issue-label: maintenance
      issue-note:
        Follow the [runbook](MAINTAINING.md#platform-targets) to resolve the
        findings.
```

### Report Only

Without an issue, the action needs no `issues` permission:

```yaml
- name: 🧭 Check Platform Targets
  id: platform-check
  uses: simbo-actions/platform-check@<SHA> # vX.Y.Z
  with:
    issue: false

- name: 📣 Show Result
  env:
    STATUS: ${{ steps.platform-check.outputs.status }}
    FINDINGS: ${{ steps.platform-check.outputs.findings }}
  run: echo "Platform check: $STATUS ($FINDINGS findings)"
```

### As a Gate

Fail the job on findings, for example in a release workflow:

```yaml
- name: 🧭 Check Platform Targets
  uses: simbo-actions/platform-check@<SHA> # vX.Y.Z
  with:
    issue: false
    fail-on-findings: true
```

### With a GitHub App

An app token creates the issue as the app's bot user, so `issue-author` names
it:

```yaml
- name: 🧭 Check Platform Targets
  uses: simbo-actions/platform-check@<SHA> # vX.Y.Z
  with:
    token: ${{ steps.app-token.outputs.token }}
    issue-author: ${{ steps.app-token.outputs.app-slug }}[bot]
```

## Inputs

| Input               | Description                                                                                             | Required | Default                   |
| ------------------- | ------------------------------------------------------------------------------------------------------- | -------- | ------------------------- |
| `working-directory` | A directory inside the repository; the check runs from the monorepo root or the nearest `package.json`  | false    | `.`                       |
| `config`            | The configuration file relative to the root; without it, `platform-check.config.yml` or `.yaml` is used | false    |                           |
| `token`             | The token for the issue; needs `issues: write`                                                          | false    | `${{ github.token }}`     |
| `issue`             | Whether to track the findings in an issue                                                               | false    | `true`                    |
| `issue-title`       | The title of the issue; the action finds its open issue by this title                                   | false    | `Platform check findings` |
| `issue-author`      | The login that creates the issue with `token`: `github-actions[bot]`, or `<app-slug>[bot]` for an app   | false    | `github-actions[bot]`     |
| `issue-label`       | A label for a new issue and for finding it; it must exist and contain no comma                          | false    |                           |
| `issue-note`        | A note at the top of the issue, for example a link to a runbook; at most 10,000 characters              | false    |                           |
| `fail-on-findings`  | Whether findings fail the action; errors always fail it                                                 | false    | `false`                   |

The configuration file is described in the
[documentation of the platform check](https://www.npmjs.com/package/@simbo/platform-check).

## Outputs

| Output      | Description                                                                                          | Example                                   |
| ----------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `status`    | The result: `current`, `findings`, or `error`                                                        | `findings`                                |
| `findings`  | The number of findings                                                                               | `2`                                       |
| `report`    | The report as Markdown, or the error message                                                         |                                           |
| `issue-url` | The URL of the issue that the action created, updated, or closed, or failed to update; empty if none | `https://github.com/owner/repo/issues/12` |

None of the outputs is secret.

## Token and Permissions

- **`GITHUB_TOKEN`:** works with `contents: read` and `issues: write`.  
  Its issues are created by `github-actions[bot]`, the default of
  `issue-author`.
- **GitHub App installation token:** with `issues: write` on the repository; set
  `issue-author` to `<app-slug>[bot]`.
- **`issue: false`:** the action makes no API requests and needs only
  `contents: read` for the checkout.

The action always works on the issues of the repository of the workflow run.

## Re-Runs and Failures

- A re-run finds the issue of the first run and updates it instead of creating
  another one.
- If the check fails, the issue stays unchanged, so a failed run never closes
  it.
- If the issue cannot be updated, for example without `issues: write`, the step
  fails after the report is in the job summary and the outputs; `issue-url`
  names the issue if it was found.  
  An issue that is closed but not yet commented is not commented again by a
  later run.
- The report sets scoped package names such as `@types/node` as code, so they
  never mention users or teams in the issue.
- Runs at the same time can create two issues; a `concurrency` group for the
  workflow, as in [Usage](#usage), prevents that.
- An issue body has at most 65,536 characters; a longer report is truncated, and
  the job summary has all of it.
- API requests that hit a rate limit wait as long as GitHub asks for and are
  retried up to 4 times (`@octokit/plugin-throttling`).

## Security

- **Code of the repository:** the action loads TypeScript and the data packages
  from the `node_modules` of the checked repository and runs them.  
  The install step of the job already runs code of these dependencies; run the
  action only on repositories whose dependencies you trust, like any build.
- **Configuration:** only YAML; no code of the configuration file is run.
- **Network:** the check fetches the Node.js release schedule from GitHub and
  package data from the npm registry, without credentials.
- **Token:** used only for the issues of the repository; the action never
  changes code, labels, or settings.
- **Verifying a release:** pin the action by the commit SHA of a release tag.  
  Every release has an archive with a `SHA256SUMS` file and build provenance:

  ```sh
  sha256sum --check SHA256SUMS
  gh attestation verify platform-check-vX.Y.Z.tar.gz --repo simbo-actions/actions
  ```

- **Reporting vulnerabilities:** privately, see the
  [security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

## Limitations

- The repository must be checked out and installed, with `typescript@^6`,
  `@mdn/browser-compat-data@^8`, and for browser targets `web-features@^3` at
  the root.
- The check needs network access to GitHub and the npm registry.
- The action does not create labels; `issue-label` must exist.
- It manages one issue per title and author; it does not fix findings.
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

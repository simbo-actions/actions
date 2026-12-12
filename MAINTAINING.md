# 🔄 Simbo's Actions — Maintaining

Runbooks for the recurring tasks of maintainers.  
Every runbook has a trigger and steps to follow.

- How things work: [ARCHITECTURE.md](ARCHITECTURE.md)
- The requirements: [STANDARDS.md](STANDARDS.md)

Commands are run from the repository root unless noted otherwise.

## Overview

| Task                                                                          | When                                                                      |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Dependabot pull requests](#dependabot-pull-requests)                         | weekly, after a release, or when assigned                                 |
| [Scanner findings](#scanner-findings)                                         | `checks` or `security` fails on osv-scanner                               |
| [Secret found](#secret-found)                                                 | `checks`, `security`, or the pre-commit hook fails on Gitleaks            |
| [Expiring accepted findings](#expiring-accepted-findings)                     | monthly                                                                   |
| [Pinned tools](#pinned-tools)                                                 | monthly                                                                   |
| [Security fixes as overrides](#security-fixes-as-overrides)                   | monthly                                                                   |
| [npm dependency updates](#npm-dependency-updates)                             | monthly                                                                   |
| [Major updates](#major-updates)                                               | monthly                                                                   |
| [Platform targets](#platform-targets)                                         | monthly                                                                   |
| [Marketplace listing](#marketplace-listing)                                   | after a release                                                           |
| [Failed release](#failed-release)                                             | when release or publish fails                                             |
| [Broken action in the release process](#broken-action-in-the-release-process) | a merged update of an own action breaks release or publish                |
| [Settings of action repositories](#settings-of-action-repositories)           | when a setting should change                                              |
| [Organization profile](#organization-profile)                                 | when the organization should be presented differently                     |
| [Sandbox](#sandbox)                                                           | a pull request waits for approval, or a write test in `smoke-tests` fails |
| [Security reports](#security-reports)                                         | when a report arrives                                                     |
| [Pull requests from forks](#pull-requests-from-forks)                         | when a contributor opens one                                              |
| [App private key](#app-private-key)                                           | yearly, and immediately if it may have leaked                             |
| [App permissions](#app-permissions)                                           | when a step needs a new permission                                        |
| [Node.js runtime](#nodejs-runtime)                                            | when GitHub announces a new runtime                                       |
| [New major version](#new-major-version)                                       | with every major release                                                  |

## Dependabot Pull Requests

Low-risk updates are merged automatically (see
[STANDARDS.md](STANDARDS.md#maintenance)); all others are assigned to the owner.

After a release of an action, request the updates instead of waiting for the
daily run: in the repository, open Insights → Dependency graph → Dependabot, and
choose "Check for updates" for the ecosystem `github-actions`.  
The run appears as the workflow "Dependabot Updates" in Actions, with its log.

1. Open the assigned pull requests.
2. For every update, read the release notes or changelog of the new versions.
   Look for breaking changes, new permissions, new network access, and
   unexpected maintainers.
3. Wait for `checks`.  
   If it fails, fix the cause on the branch or close the pull request with a
   reason.
4. Approve, then merge with squash.
5. For npm updates, the job `dependency-changeset` adds the changesets after the
   merge: a patch for the actions whose bundled dependencies changed, and one
   for the package `changelog` for all other dependencies. Check that the
   release starts.
6. For `simbo-actions/*` updates, check that the new version was released by the
   release process of this repository: a tag on a verified commit and a release
   with build provenance (see [SECURITY.md](SECURITY.md#verifying-a-release)).
   The tag objects themselves are not signed (see
   [ARCHITECTURE.md](ARCHITECTURE.md#design-decisions)).  
   The release and publish workflows run the new version with the app
   credentials from the next release on; read its changelog like that of any
   other action.

## Scanner Findings

osv-scanner reports a vulnerability, a malicious package, or a license that is
not allowed.

1. Reproduce locally: `pnpm run check:vulnerabilities` (needs
   `brew install osv-scanner`).
2. **Malicious package:** remove it immediately, check where it came from, and
   treat the event as a [security report](#security-reports).
3. **Vulnerability with a fixed version:**
   1. Update the direct dependency: `pnpm up -r <package>`.
   2. If only an indirect dependency is affected and its dependent does not
      allow the fix yet, add an override to `pnpm-workspace.yaml`, limited to
      the vulnerable range, for example `fast-uri@>=3.0.0 <3.1.9: ^3.1.9`.
   3. Run `pnpm install` and `pnpm run preflight`.
4. **Vulnerability without a usable fix:** if the package is not bundled and the
   vulnerable code path is not reachable, add an entry to `osv-scanner.toml`
   with the ID, a reason, and `effectiveUntil` at most three months ahead.
   Otherwise, replace the dependency.
5. **License not allowed:** replace the dependency, or, for a development tool
   with an acceptable license, extend the list in `check:vulnerabilities` and in
   [STANDARDS.md](STANDARDS.md#dependencies) in the same pull request.
6. **License `UNKNOWN` of an own `@simbo` package:** osv-scanner takes licenses
   from deps.dev, which lists new versions only hours to days after their
   release. Every `@simbo` package has a permanent license override in
   `osv-scanner.toml`; if a new one is missing, add an entry like the others,
   after checking its license with `npm view <package> license`.
7. Add a changeset if bundled code changes.

## Secret Found

Gitleaks reports a potential secret, as annotation in `checks` or `security`, or
in the pre-commit hook.  
The value is redacted everywhere.

1. Find the location in the annotation or the job summary of `checks`, or run
   `gitleaks git -v --redact` locally.
2. **Real secret:** revoke or rotate it at its provider **first**; a pushed
   secret is compromised, also in a fork.  
   Then remove it from the code.  
   If it reached `main`, check the audit log and the provider for misuse, and
   treat the event as a [security report](#security-reports).
3. **False positive:** add the fingerprint that `gitleaks git -v` prints to
   `.gitleaksignore`, with a comment why, in the same pull request.

## Expiring Accepted Findings

1. Open `osv-scanner.toml` and check every `effectiveUntil`; the license
   overrides of the own `@simbo` packages have none.
2. For entries expiring within the next month, check whether a fix exists now
   and follow [Scanner findings](#scanner-findings).
3. Remove entries that are no longer needed.

## Pinned Tools

Dependabot does not update tools downloaded by workflows or built into actions.

osv-scanner is not pinned here: Google's workflows bring it, and Dependabot
updates them.

| Tool       | Pinned in                                                                                                                            | Releases                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| actionlint | `.github/workflows/checks.yml` (Linux amd64)                                                                                         | [rhysd/actionlint](https://github.com/rhysd/actionlint/releases)   |
| Gitleaks   | [`actions/gitleaks-scan/src/gitleaks-scan-constants.ts`](actions/gitleaks-scan/src/gitleaks-scan-constants.ts) (Linux x64 and arm64) | [gitleaks/gitleaks](https://github.com/gitleaks/gitleaks/releases) |

1. Check the latest release.  
   Use it only if it is at least 7 days old.
2. Read the release notes.
3. Take the SHA-256 checksums from the release's checksum file, for example:

   ```sh
   gh release download v8.30.1 -R gitleaks/gitleaks -p 'gitleaks_*_checksums.txt' -O - | grep -E 'linux_(x64|arm64)'
   ```

4. Update the version and the checksums where the tool is pinned.
5. For Gitleaks, add a patch changeset for `gitleaks-scan`.  
   The new version reaches all repositories with the next release of the action,
   the secret scans of this monorepo with the Dependabot update of its pin.
6. Update the local installations
   (`brew upgrade actionlint gitleaks osv-scanner shellcheck`).

## npm Dependency Updates

Dependabot updates single dependencies; this runbook updates all of them at
once, including the locked indirect dependencies.

1. Update in steps, from the safest to the riskiest:

   ```sh
   pnpm run ncu:patch
   pnpm run ncu:minor
   pnpm run ncu:latest
   ```

   The `ncu` scripts skip `npm` and `pnpm`; `ncu:latest` also skips
   `@types/node` and `typescript`. For major updates, follow
   [Major updates](#major-updates).

2. Run `pnpm install`, then `pnpm update -r` to resolve all dependencies in the
   lockfile, indirect ones included, to the newest versions within their ranges.
   The `ncu` scripts change only the ranges in the `package.json` files, and
   `pnpm install` keeps every locked version that still satisfies its range.
3. Run `pnpm audit`. Fix what an update can fix; assess the rest as described in
   [Scanner findings](#scanner-findings).
4. Run `pnpm run preflight`.
5. Write changesets as described in "Writing Changesets" in
   [DEVELOPMENT.md](DEVELOPMENT.md#writing-changesets): a patch for every action
   whose bundle changes, and one for the package `changelog` for all other
   updates. Compare the bundles of `main` and of the branch to find the actions.

pnpm itself is updated on its own: change `packageManager` in `package.json`,
run `pnpm install`, and add a changeset for `changelog`.

## Major Updates

Dependabot proposes no major updates of npm dependencies: they often need
changes to code or configuration and are planned work.  
`@types/node` follows the Node.js runtime, see
[Node.js runtime](#nodejs-runtime). `typescript` follows the peer ranges of
`@simbo/tsconfig` and `typescript-eslint`.

1. List the available major updates: `pnpm outdated -r`.
2. For every update, read the release notes and the migration guide.  
   Decide whether to update now, later, or not at all.
3. Update interactively with `pnpm run ncu:latest` (it never offers
   `@types/node` and `typescript`), one package or a group of related packages
   per pull request. Then continue with step 2 of
   [npm dependency updates](#npm-dependency-updates).
4. Run `pnpm run preflight` and fix what breaks.
5. Add a changeset for the affected actions if bundled code changes.

## Platform Targets

`pnpm run check:platform` checks with
[`@simbo/platform-check-cli`](https://npmjs.com/package/@simbo/platform-check-cli)
whether `engines`, `@types/node`, and the `lib` and `target` of the TypeScript
configurations are still current. It fetches data from GitHub and npm, so it is
not part of `preflight` or CI.

1. Run `pnpm run check:platform`.
2. For a finding about `lib` or `target`, change the workspace configurations or
   update `@simbo/tsconfig`, then run `pnpm run preflight`.
3. Node.js release lines follow the runtime of the runner, see
   [Node.js runtime](#nodejs-runtime); lines the runner does not offer are
   listed under `droppedNodeLines` in `platform-check.config.yml`.

## Security Fixes as Overrides

1. Open `overrides` in `pnpm-workspace.yaml`.
2. For every entry, check whether the dependents now require the fixed version
   (`pnpm why -r <package>`).
3. Remove entries that are no longer needed, run `pnpm install` and
   `pnpm run check:vulnerabilities`.

## Marketplace Listing

Not every version needs to be listed; list at least every new major version and
new actions.

Listing works for immutable releases as well.  
Saving a release that is still mutable makes it immutable, because immutable
releases are on in the action repositories; this concerns releases published
before they were switched on.

1. Open the release in the action repository, for example
   `https://github.com/simbo-actions/<action>/releases`.
2. Edit the release and check "Publish this Action to the GitHub Marketplace".  
   The form checks `action.yml`: the description must have fewer than 125
   characters, which `pnpm run check:actions` ensures.
3. Choose the categories and save.  
   If the form reports errors without showing any, save again.

## Broken Action in the Release Process

The release and publish workflows use the published actions of this
organization, pinned by SHA.  
If a new version breaks them, the fix cannot be released with that version.

1. Pin the affected action back to the last working version: replace the SHA and
   the version comment in every workflow that uses it.  
   Merge the pull request with a changeset for the package `changelog`; it
   releases no action.
2. Fix the action on `main` with a patch changeset; the release now runs with
   the old version and publishes the fix.
3. Merge the Dependabot pull request for the fixed version, after checking that
   its release is complete (tag on a verified commit, release with build
   provenance).

## Failed Release

1. Open the failed run of `release` or `publish` and find the failing step.
2. **Before the release commit:** fix the cause on `main`; the next push with
   the changesets starts the release again.
3. **After the release commit, with tags missing:** the changesets are
   integrated, so a re-run of `release` fails. Create the missing tags with
   `signed-commit`: with nothing to commit, it creates the tags on the current
   head; or create them as organization admin on the release commit.
4. **After the tags were created, with a cause outside the code:** for example a
   timeout or a missing permission. Fix the cause and re-run the failed publish
   run.  
   Publishing is idempotent: settings are applied again, an unchanged content
   creates no commit and only completes the tag, leftover draft releases are
   removed, and an already published release is skipped.
5. **After the tags were created, with a cause in the code:** a re-run fails
   again, because publish uses the actions and workflows at the release tag. Fix
   the cause on `main` and release a new patch version.
6. **If a version must be withdrawn:** a published release is immutable, so
   publish a new patch version instead.  
   Only a version whose release is still a draft can be removed: delete the
   draft and the tags (`<action>/vX.Y.Z` in the monorepo, `vX.Y.Z` in the action
   repository) as organization admin.

## Settings of Action Repositories

1. Change
   [`.github/managed-repository-settings.yml`](.github/managed-repository-settings.yml)
   in a pull request, with a changeset for the package `changelog`.  
   Explain a non-obvious setting with a comment next to it.
2. Every following publish applies the settings.  
   To apply them to all action repositories at once, run
   `apply-repository-settings` with `dry-run: true` first and check the changes.
3. Document the change in
   [ARCHITECTURE.md](ARCHITECTURE.md#managing-action-repositories).

## Organization Profile

1. Change the files in [`organization/`](organization/README.md).  
   The list of actions in `organization/profile/README.md` is generated: run
   `pnpm run actions-list` after changing an action's title or description, or
   the generator in
   [`tooling/src/actions-list.ts`](tooling/src/actions-list.ts); the release
   commit updates the versions.
2. Merge to `main` with a changeset.  
   After the release, the workflow `publish-organization` publishes the content
   of the release commit to `simbo-actions/.github`.
3. Check the profile on
   [github.com/simbo-actions](https://github.com/simbo-actions).

## Sandbox

The write tests of `smoke-tests` run against
[`simbo-actions/sandbox`](https://github.com/simbo-actions/sandbox) (see
[ARCHITECTURE.md](ARCHITECTURE.md#integration-tests)).

**Approving a run of a pull request:**

1. Read the diff of the pull request, at least everything under `.github/`, and
   the scripts and dependencies it changes: the code runs with the key of the
   app `simbo-actions-sandbox`, which is admin of the sandbox.
2. Approve only the commit you read; every push needs a new approval.
3. In the run of `checks`, choose **Review deployments**, select
   `smoke-test-pr`, and approve.
4. **Suspicious run:** if an approved run did more than the tests, or the
   sandbox shows content nobody created on purpose, treat the sandbox key as
   leaked: delete it in the settings of the app `simbo-actions-sandbox` first,
   then follow [App private key](#app-private-key), remove the content, and
   check the audit log.

**A write test fails:**

1. Open the failed job and its job summary; the verification step names what
   differed.
2. **Cause in the action:** fix it; on `main`, the release waits for the smoke
   tests.
3. **Cause in the sandbox,** for example a manual change: the next run
   configures the sandbox again and removes the leftovers of finished runs.
4. **Missing environment or credentials:** `smoke-test` (only `main`) and
   `smoke-test-pr` (all branches, a maintainer approves) hold the secret
   `SIMBO_ACTIONS_SANDBOX_APP_PRIVATE_KEY` and the variable
   `SIMBO_ACTIONS_SANDBOX_APP_CLIENT_ID`, see
   [App private key](#app-private-key).

**Recreating the sandbox:** the sandbox can be deleted at any time.

1. The next run on `main` creates it with the app `simbo-actions`, then fails
   with a warning.
2. Add the new repository to the installation of the app `simbo-actions-sandbox`
   (organization settings → GitHub Apps → `simbo-actions-sandbox` → Repository
   access).
3. Re-run the failed jobs.

## Security Reports

1. Acknowledge the report in the private advisory within 7 days.
2. Reproduce and assess the impact.
3. Fix it in a temporary private fork of the advisory, then release a new
   version.
4. Publish the advisory with the fixed versions and credit the reporter, unless
   they prefer not to be credited.

## Pull Requests from Forks

Workflows of pull requests from forks need approval.

1. Read the changes, especially workflows, scripts, and dependencies, before
   approving the run.
2. Approve the workflow run in the pull request.

## App Private Key

Two GitHub Apps have private keys:

| App                     | Secret                                  | Environments                  |
| ----------------------- | --------------------------------------- | ----------------------------- |
| `simbo-actions`         | `SIMBO_ACTIONS_APP_PRIVATE_KEY`         | `release`                     |
| `simbo-actions-sandbox` | `SIMBO_ACTIONS_SANDBOX_APP_PRIVATE_KEY` | `smoke-test`, `smoke-test-pr` |

Rotate both the same way.

Yearly rotation:

1. In the app settings, generate a new private key.
2. Store it in the password manager and set it in every environment of the app
   (Settings → Environments → the environment → Secrets).
3. Run a workflow that uses the app, for example re-run the last publish, and
   check that it works.
4. Delete the old key in the app settings.

Possibly leaked key:

1. Delete the key in the app settings **first**.
2. Follow the steps of the yearly rotation.
3. Check the audit log and the recent workflow runs for unexpected activity.

## App Permissions

1. Add the permission in the app settings only when a step needs it, and accept
   the change in the installation.
2. Request it only in that step (`permission-<name>` of
   `actions/create-github-app-token`).
3. Document it in [ARCHITECTURE.md](ARCHITECTURE.md#github-app) in the same pull
   request.
4. Remove permissions that are no longer used.

## Node.js Runtime

When the GitHub Actions runner offers a new Node.js runtime:

1. Change `using:` in every `action.yml`.
2. Update `.nvmrc`, `engines` in all `package.json` files, and `@types/node` to
   the same major version.
3. Update `droppedNodeLines` in `platform-check.config.yml` and run
   `pnpm run check:platform`.
4. Run `pnpm run preflight`.
5. Add a major changeset for every action.

## New Major Version

1. Describe the breaking changes and the migration in the changeset.
2. List the new version in the Marketplace.

[SECURITY.md](SECURITY.md) and [SUPPORT.md](SUPPORT.md) describe the supported
versions as a rule (the latest major version) and need no update.

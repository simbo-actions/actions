# 🔄 Simbo's Actions — Architecture

How this monorepo develops, releases, and publishes GitHub Actions, and how it
manages the action repositories in the organization
[`simbo-actions`](https://github.com/simbo-actions).

- The quality and security requirements: [STANDARDS.md](STANDARDS.md)
- Local development: [DEVELOPMENT.md](DEVELOPMENT.md)

## Contents

- [Approach](#approach)
- [Overview](#overview)
- [Repositories](#repositories)
- [Integration Tests](#integration-tests)
- [From Changeset to Release](#from-changeset-to-release)
- [Publishing an Action](#publishing-an-action)
- [Managing Action Repositories](#managing-action-repositories)
- [Organization Repository](#organization-repository)
- [GitHub App](#github-app)
- [Identity, Tokens, and Permissions](#identity-tokens-and-permissions)
- [Trust Boundaries](#trust-boundaries)
- [Tags and Versions](#tags-and-versions)
- [Dependency Updates](#dependency-updates)
- [Vulnerability, Secret, and License Checks](#vulnerability-secret-and-license-checks)
- [Rate Limits](#rate-limits)
- [Marketplace](#marketplace)
- [Node.js Runtime](#nodejs-runtime)
- [Design Decisions](#design-decisions)

## Approach

Three properties of GitHub Actions shape this monorepo:

- A JavaScript action runs from the build that is committed in its repository.
- The Marketplace lists one action per repository, from its root `action.yml`.
- Workflows reference an action by a tag; a major tag like `v1` has to follow
  every release of its major version.

So every release writes to the repository that its users run: build, commit,
tags, release. This step decides which code runs in their workflows, so it is
automated, reproducible, and restricted.

This monorepo keeps source and distribution apart.  
Actions are developed and tested here. A release builds them in CI and then:

- commits the build to the action repository as a verified commit,
- creates the version tag and the release with build provenance,
- moves the floating tag forward.

Only the release process writes to an action repository, with short-lived tokens
of a GitHub App.

## Overview

All actions are developed in one place and published to repositories of their
own.  
Consumers only use the action repositories, pinned by commit SHA.

```mermaid
flowchart LR
  subgraph monorepo["simbo-actions/actions (monorepo)"]
    actions["actions/NAME/<br/>one package per action"]
    tooling["tooling/<br/>monorepo checks and helpers"]
    workflows[".github/workflows/<br/>checks, smoke-tests, release,<br/>publish, publish-organization, security"]
    organization["organization/<br/>profile, community files"]
  end

  bot(["simbo-actions[bot]<br/>GitHub App"])

  subgraph org["organization simbo-actions"]
    repos["simbo-actions/NAME<br/>one repository per action:<br/>build artifacts, tags, releases"]
    profile["simbo-actions/.github<br/>profile, community files"]
  end

  consumer["consumer workflows<br/>uses: simbo-actions/NAME@SHA"]

  actions -- "used via ./actions/NAME" --> workflows
  tooling --> workflows
  organization --> workflows
  workflows -- "runs as" --> bot
  bot -- "creates, configures, publishes" --> repos
  bot -- "publishes organization/" --> profile
  repos --> consumer
```

## Repositories

| Repository               | Contains                                                                         | Changed by                           |
| ------------------------ | -------------------------------------------------------------------------------- | ------------------------------------ |
| `simbo-actions/actions`  | Source, tests, and docs of all actions; tooling; workflows                       | Maintainers and contributors via PRs |
| `simbo-actions/<action>` | Build artifacts of one action: `action.yml`, `dist/`, README, changelog, license | Only the publish workflow            |
| `simbo-actions/sandbox`  | Nothing permanent: the target of the integration tests of the write actions      | Only the workflow `smoke-tests`      |

The action repositories have issues, pull requests, discussions, wiki, and
projects disabled.  
The section "About Simbo's Actions" of every action README points to the
monorepo; issues and contributions go there.

Workspaces in the monorepo:

| Workspace         | Purpose                                                        |
| ----------------- | -------------------------------------------------------------- |
| `actions/<name>/` | One action: `action.yml`, `src/`, tests, README, `LICENSE.md`  |
| `tooling/`        | Monorepo-specific checks and helpers, with tests               |
| `changelog/`      | Changelog of the monorepo itself                               |
| `organization/`   | Content of the organization repository `simbo-actions/.github` |

The release and publish workflows use the published actions of this
organization, pinned by SHA: [`signed-commit`](actions/signed-commit/README.md),
[`apply-repository-settings`](actions/apply-repository-settings/README.md),
[`staged-release`](actions/staged-release/README.md), and
[`floating-version-tags`](actions/floating-version-tags/README.md); their jobs
without credentials use [`version-bumps`](actions/version-bumps/README.md),
[`parse-release-tag`](actions/parse-release-tag/README.md), and
[`changelog-section`](actions/changelog-section/README.md). The checks use
[`gitleaks-scan`](actions/gitleaks-scan/README.md),
[`changesets-required`](actions/changesets-required/README.md), and
[`changesets-status`](actions/changesets-status/README.md), so that a pull
request cannot change the checks it is tested by.  
A new version reaches the release process through a Dependabot pull request that
a maintainer reviews, like any other dependency.

Every action in `actions/<name>/` is published to `simbo-actions/<name>`.

## Integration Tests

The workflow `smoke-tests` tests the built actions against the real API, one job
per action, before every release:

- **Read-only tests** run on every pull request and push, without secrets, for
  example dry runs against public repositories.
- **Write tests** run against the repository
  [`simbo-actions/sandbox`](https://github.com/simbo-actions/sandbox), on `main`
  and on pull requests of this repository:
  - `apply-repository-settings` configures the sandbox like an action
    repository, checks that a second run changes nothing, and creates and
    renames a label;
  - `signed-commit` commits to a new branch with a file pattern, commits on top,
    and tags the head without changes;
  - `staged-release` publishes a release with an asset and generated notes and
    skips it in a re-run;
  - `floating-version-tags` creates and moves an annotated floating tag.

The write tests act as a second GitHub App, `simbo-actions-sandbox`, which is
installed only on the sandbox.  
Its key can do nothing outside the sandbox, so the tests can also run for code
that is not merged yet:

| Run                                     | Environment     | Runs                                |
| --------------------------------------- | --------------- | ----------------------------------- |
| Push to `main`                          | `smoke-test`    | automatically, before the release   |
| Pull request from a branch of this repo | `smoke-test-pr` | after a maintainer approves the run |
| Pull request from a fork, Dependabot    | –               | not at all; reported as skipped     |

Only the job `sandbox` uses the app `simbo-actions`: on `main`, in the
environment `release`, it creates the sandbox if it is missing.

The write tests run the actions built in the same run, because they test this
code; like the privileged jobs of the release, they run no npm code, and every
token is restricted to the sandbox.  
`checks` passes both keys to `smoke-tests` by name: a called workflow gets an
environment secret only if its caller passes it. Each key resolves only in the
jobs whose environment holds it.

Runs may overlap, for example several pull requests and `main`.  
Every name carries the run ID: branches and tags under `smoke/<run>-<attempt>/`,
labels `smoke-<run>-<attempt>`, and the floating tags of a run under its own
prefix.

The sandbox keeps no history of the tests:

- nothing is committed to its `main`, which holds only the initial commit of
  `auto_init`;
- every job removes its branches, tags, releases, and labels, also when it
  fails;
- the first job removes what finished runs left behind, for example when a
  runner was lost; runs that are still going are left alone.

What stays are the settings and rulesets, applied the same way on every run.

## From Changeset to Release

Every change to an action comes with a changeset.  
A push to `main` with changesets starts the release automatically.

```mermaid
sequenceDiagram
  autonumber
  actor dev as Maintainer
  participant main as main branch
  participant checks as Checks workflow
  participant release as Release workflow
  participant publish as Publish workflow
  participant org as Publish Organization workflow

  dev->>main: merge pull request with changeset
  main->>checks: push event
  checks->>checks: build, test, lint, scan, smoke tests
  checks->>release: dispatch with the checked SHA (GITHUB_TOKEN, actions: write)
  release->>release: job build: changeset version, patch (no credentials)
  release->>release: job release: apply and check the patch
  release->>main: signed commit "ci(release): …"
  release->>main: tag ACTION/vX.Y.Z (one API call per tag)
  release->>org: dispatch with the release commit SHA (GITHUB_TOKEN, actions: write)
  main->>publish: push event per tag
  publish->>publish: publish one action (see next section)
```

Only the dispatch by `checks` releases: the workflow skips runs whose actor is
not `github-actions[bot]`, so a manual run cannot bypass failed checks. A re-run
keeps the actor of the original run.  
The release builds only the commit that `checks` tested: it checks out `main`
and fails before running any code if `main` is no longer at that commit. The
release of the later commit takes over. It never checks out a commit from an
input, so only code from `main` runs with access to the cache of `main`.  
The release commit and the tags are created via the GitHub API with
[`signed-commit`](actions/signed-commit/README.md): the commit is verified, the
annotated tags point to it without a signature of their own.  
The tag `changelog/vX.Y.Z` of the monorepo changelog starts no publish run.

## Publishing an Action

One publish run per tag `<action>/vX.Y.Z`; the tag names the action and its
repository `simbo-actions/<action>`.

```mermaid
flowchart TD
  tag(["tag ACTION/vX.Y.Z"]) --> build

  subgraph buildJob["job: build (no environment, no secrets)"]
    build["checkout at tag, install, build"]
    assemble["assemble content and assets,<br/>release notes from changelog"]
    build --> assemble
  end

  assemble -- "artifact" --> attest

  subgraph job["job: publish (environment release, no npm code,<br/>published actions pinned by SHA)"]
    attest["attest build provenance"]
    create["create repository if missing<br/>(auto_init)"]
    configure["apply-repository-settings<br/>(only what differs)"]
    commit["signed-commit<br/>content + tag vX.Y.Z"]
    release["staged-release<br/>draft, assets, publish"]
    floating["floating-version-tags<br/>move vX forward"]

    attest --> create --> configure --> commit --> release --> floating
  end
```

Third-party code (install, build) runs only in the job `build`, which has no
environment and no secrets.  
The job `publish` downloads its artifact and runs the published actions of this
organization, pinned by SHA; it runs no npm code and no actions built in the
same run, which `pnpm run check:actions` checks.  
Each step requests its own token, see
[Identity, Tokens, and Permissions](#identity-tokens-and-permissions).

The same split applies to `release`, `publish-organization`, and the changeset
for dependency updates in `checks`.  
In `release`, the build job hands over a patch; the privileged job applies it
and fails if it touches anything but the files a release changes.

Release assets and how to verify them:

| Asset                          | Content                                                      |
| ------------------------------ | ------------------------------------------------------------ |
| `<action>-vX.Y.Z.tar.gz`       | The published content of the release                         |
| `SHA256SUMS`                   | SHA-256 checksum of the archive                              |
| Build provenance (attestation) | Signed statement that the archive was built by this workflow |

```sh
gh attestation verify signed-commit-v1.0.0.tar.gz --repo simbo-actions/actions
```

## Managing Action Repositories

The publish process owns the action repositories.  
It creates a missing repository and, on every publish, applies the settings in
[`.github/managed-repository-settings.yml`](.github/managed-repository-settings.yml)
with [`apply-repository-settings`](actions/apply-repository-settings/README.md):
it compares them with the current state and corrects what differs.  
The file is YAML, with comments that explain the choices.

Manual changes in an action repository are reset by the next publish.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Missing
  Missing --> Created: create with auto_init<br/>(verified initial commit)
  Created --> Configured: apply settings and rulesets
  Configured --> Published: signed commit, tag, release
  Published --> Drifted: manual change
  Drifted --> Configured: next publish<br/>corrects the difference
  Published --> Configured: next publish<br/>(nothing to change)
```

Settings applied to every action repository:

| Area                   | Setting                                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| General                | Issues, pull requests, discussions, wiki, and projects off; description from `package.json`; homepage is the monorepo; topics `github-actions`, `simbo-actions` |
| Merge                  | Squash only, auto-merge allowed, update branch suggested, branches deleted after merge                                                                          |
| Security               | Secret scanning with push protection, Dependabot alerts, private vulnerability reporting on                                                                     |
|                        | Dependabot security updates and code scanning off: the content is generated and overwritten by every publish; the source is scanned in the monorepo             |
| Actions                | Off: the repositories have no workflows                                                                                                                         |
| Ruleset "Main Branch"  | No deletion, no force push, linear history, signed commits, pull requests with squash only                                                                      |
| Ruleset "Release Tags" | `v*` (release and floating tags): creating, updating, and deleting only via bypass                                                                              |
| Bypass                 | The app `simbo-actions` and organization admins                                                                                                                 |
| Releases               | Immutable releases                                                                                                                                              |

## Organization Repository

The repository
[`simbo-actions/.github`](https://github.com/simbo-actions/.github) holds:

- the organization profile (`profile/README.md`, shown on
  [github.com/simbo-actions](https://github.com/simbo-actions));
- the default community files, which GitHub shows in every repository of the
  organization without its own: `CONTRIBUTING.md`, `SECURITY.md`, `SUPPORT.md`,
  `CODE_OF_CONDUCT.md`. They all point to this monorepo.

The content lives in [`organization/`](organization/README.md).  
The workflow `publish-organization` publishes it the same way as an action:

- it creates the repository if missing,
- applies the settings of `.github/managed-repository-settings.yml`,
- and commits the content with `signed-commit`.

The release dispatches it with the SHA of the release commit, so it publishes
only checked content with the released versions. Every change on `main` has a
changeset, so it reaches the organization with the next release.

The list of actions in the profile is generated with `pnpm run actions-list`.  
The release workflow updates it in every release commit, so the profile shows
the latest versions.

## GitHub App

All automation that writes in the organization acts as the GitHub App
`simbo-actions[bot]`; the integration tests act as a second app,
`simbo-actions-sandbox[bot]`, which can only reach the sandbox.  
No personal tokens are used.

| Aspect                 | Setting                                                                                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Installation           | Organization `simbo-actions`, all repositories: the publish process creates new repositories, which must be covered without manual steps             |
| Repository permissions | `administration: write` to create and configure action repositories; `contents: write` for commits, tags, and releases; `metadata: read`             |
| Not granted            | `workflows` (no step writes workflow files), all organization permissions, webhooks and events                                                       |
| Credentials            | In the environment `release`: the private key as secret (`SIMBO_ACTIONS_APP_PRIVATE_KEY`), the client ID as variable (`SIMBO_ACTIONS_APP_CLIENT_ID`) |
| Rulesets               | Bypass actor in the rulesets of the monorepo and of every action repository, together with organization admins                                       |

Two levels limit what a token can do:

- the installation permissions are the maximum;
- every step requests only a part of them, for one repository, see
  [Identity, Tokens, and Permissions](#identity-tokens-and-permissions).

- A permission is added to the installation only together with the step that
  needs it, and documented here.
- The private key is rotated yearly, and immediately if it may have leaked; see
  [MAINTAINING.md](MAINTAINING.md).

The app `simbo-actions-sandbox` for the [integration tests](#integration-tests):

| Aspect                 | Setting                                                                                                                                                                                      |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Installation           | Only the repository `simbo-actions/sandbox`                                                                                                                                                  |
| Repository permissions | `administration: write` to configure the sandbox; `contents: write` for commits, tags, and releases; `issues: write` for labels; `metadata: read`                                            |
| Credentials            | In the environments `smoke-test` and `smoke-test-pr`: the private key as secret (`SIMBO_ACTIONS_SANDBOX_APP_PRIVATE_KEY`), the client ID as variable (`SIMBO_ACTIONS_SANDBOX_APP_CLIENT_ID`) |

## Identity, Tokens, and Permissions

Release and publish run as the GitHub App `simbo-actions[bot]`.  
Its private key lives in the environment `release`, which only `main` and
release tags can use.  
The integration tests use the app `simbo-actions-sandbox` instead, see
[Integration Tests](#integration-tests).  
Every step requests its own token, restricted to one repository and the
permissions it needs.

| Step                             | Token          | Repository        | Permissions                                                         |
| -------------------------------- | -------------- | ----------------- | ------------------------------------------------------------------- |
| Checks (all jobs except below)   | `GITHUB_TOKEN` | monorepo          | `contents: read`                                                    |
| Dispatch release                 | `GITHUB_TOKEN` | monorepo          | `actions: write`                                                    |
| Dispatch publish organization    | `GITHUB_TOKEN` | monorepo          | `actions: write`                                                    |
| Release commit and tags          | app token      | monorepo          | `contents: write`                                                   |
| Changeset for dependency updates | app token      | monorepo          | `contents: write`                                                   |
| Create action repository         | app token      | monorepo (scope)  | `administration: write`, only if missing                            |
| Configure action repository      | app token      | action repository | `administration: write`                                             |
| Commit, tag, release             | app token      | action repository | `contents: write`                                                   |
| Publish organization repository  | app token      | `.github`         | `administration: write` (create, configure), then `contents: write` |
| Vulnerability scan (security)    | `GITHUB_TOKEN` | monorepo          | `security-events: write`                                            |
| Build jobs                       | `GITHUB_TOKEN` | monorepo          | `contents: read`, no environment                                    |
| Build provenance (publish job)   | `GITHUB_TOKEN` | monorepo          | `id-token: write`, `attestations: write`                            |
| Create sandbox (smoke tests)     | app token      | monorepo (scope)  | `administration: write`, only if missing                            |
| Configure sandbox, label tests   | sandbox app    | sandbox           | `administration: write`, `contents: write`, `issues: write`         |
| Write tests (smoke tests)        | sandbox app    | sandbox           | `contents: write`                                                   |
| Cleanup of finished runs         | `GITHUB_TOKEN` | monorepo          | `actions: read`                                                     |

```mermaid
flowchart LR
  key[("private key<br/>environment release")] --> token["actions/create-github-app-token<br/>one token per step"]
  token -- "contents: write<br/>monorepo" --> release["release commit, tags"]
  token -- "administration: write<br/>action repository" --> configure["apply-repository-settings"]
  token -- "contents: write<br/>action repository" --> publish["signed-commit, staged-release,<br/>floating-version-tags"]
```

Tokens are revoked at the end of each job.  
No Git credentials are stored in a checkout; commits and tags are created via
the API.

## Trust Boundaries

| Context                                                   | Secrets         | Can write to                               |
| --------------------------------------------------------- | --------------- | ------------------------------------------ |
| Pull requests, Dependabot, forks                          | none            | nothing (read-only `GITHUB_TOKEN`)         |
| Push to `main` (checks)                                   | none            | dispatches the release only                |
| Build jobs of release and publish                         | none            | nothing; they hand over an artifact        |
| Jobs with environment `release` on `main` or release tags | app key         | monorepo and action repositories, per step |
| Jobs with environment `smoke-test` on `main`              | sandbox app key | the sandbox only                           |
| Jobs with environment `smoke-test-pr`, after approval     | sandbox app key | the sandbox only                           |
| Organization admins                                       | –               | everything, via ruleset bypass             |

Jobs with an environment run no npm code: a process started by a dependency
during install or build could otherwise read the private key from a later step
on the same runner.  
Jobs with the environment `release` run only published actions, pinned by SHA,
never the ones built in the same run: a compromised build tool cannot change the
code that runs with the credentials.  
A new version of an own action is used only after a maintainer merged its
Dependabot pull request.

Fork pull requests need approval before their workflows run.  
Write tests of a pull request need approval as well: the code of the pull
request runs with the sandbox key, so the maintainer reads its changes,
especially workflows and scripts, before approving.  
The rulesets apply to all automation; only the app and organization admins
bypass them.  
In the monorepo, the ruleset "Main Branch" requires a pull request and the
checks.  
It requires no approval while the project has one maintainer, who cannot approve
their own pull requests; only maintainers can merge, so every pull request from
someone else is read before the merge.  
Once a second person gets write access, the ruleset requires one approval of the
last push (see [GOVERNANCE.md](GOVERNANCE.md#granting-access)).  
The app bypasses the ruleset always, for release commits and dependency
changesets; organization admins only when merging a pull request, never by a
direct push.

The Actions policy of the organization allows only actions and reusable
workflows owned by GitHub and these, pinned by SHA in every repository:
`simbo-actions/*`, `pnpm/setup`, `dependabot/fetch-metadata`,
`google/osv-scanner-action/*`, and `ossf/scorecard-action`.  
A new third-party action needs an entry in the policy before its first run.

## Tags and Versions

| Where             | Tag                | Created by       |
| ----------------- | ------------------ | ---------------- |
| Monorepo          | `<action>/vX.Y.Z`  | Release workflow |
| Monorepo          | `changelog/vX.Y.Z` | Release workflow |
| Action repository | `vX.Y.Z`           | Publish workflow |
| Action repository | `vX` (floating)    | Publish workflow |

- Every action is versioned independently with semantic versioning.
- **Recommended:** consumers pin the commit SHA of a release tag, with the
  version as a comment; Dependabot updates such pins.  
  A SHA cannot change.
- **Convenience:** the floating tag `vX` points to the latest stable release of
  major version `X`.  
  It is moved only by the publish workflow, with
  [`floating-version-tags`](actions/floating-version-tags/README.md), and only
  forward: to the highest stable version of its line, never to a prerelease.  
  A re-run of an older release does not move it back.
- The floating tag is an annotated tag whose message names the release, for
  example `v1 → v1.4.2 (latest stable release of major version 1)`;
  `git show v1` shows it.  
  GitHub does not sign tag objects created via the API; the commit it points to
  is verified.
- Version tags are annotated tags with the message `Release <tag>`, for example
  `Release signed-commit/v2.0.0`, created by
  [`signed-commit`](actions/signed-commit/README.md) with the app as tagger.  
  Like the floating tag, they are not signed.  
  Older version tags in the action repositories stay lightweight, because their
  releases are immutable.
- There are no `vX.Y` or `latest` tags.
- Release and floating tags are protected by the ruleset "Release Tags"
  (`v*`).  
  With immutable releases, a published version is final; the floating tag is not
  part of a release and keeps moving.

```mermaid
flowchart LR
  release(["release vX.Y.Z published"]) --> stable{"prerelease?"}
  stable -- "yes" --> keep(["vX unchanged"])
  stable -- "no" --> highest{"highest stable<br/>version of vX?"}
  highest -- "no" --> keep
  highest -- "yes" --> move(["vX moved to the<br/>commit of vX.Y.Z"])
```

## Dependency Updates

Dependabot proposes updates; what is merged automatically depends on the risk.

```mermaid
flowchart TD
  pr(["Dependabot pull request"]) --> kind{"what changes?"}
  kind -- "trusted publishers<br/>actions/*, github/*, google/*<br/>minor or patch" --> auto["auto-merge after checks"]
  kind -- "simbo-actions/*" --> owner
  kind -- "other actions,<br/>majors of actions" --> owner["assigned to the owner"]
  kind -- "npm minor or patch,<br/>weekly" --> owner
  auto --> autoMerged(["merged automatically"])
  owner --> ownerMerged(["reviewed and merged by the owner"])
  ownerMerged -- "npm dependencies changed" --> changeset["job dependency-changeset:<br/>patch changesets for affected actions<br/>and for changelog"]
  changeset --> releaseFlow(["release and publish"])
```

Updates of third-party actions and npm packages wait 7 days after their release
(cooldown).  
Dependabot pull requests never receive secrets; the changeset for npm updates is
created after the merge, in a job with the environment `release`.

- **Only bundled dependencies release an action.** The job compares the
  production dependencies of every action in `pnpm-lock.yaml` before and after
  the merge (`pnpm list --prod`); development dependencies are recorded in a
  changeset for the package `changelog` and release no action.  
  The changesets name the updated dependencies with their new ranges, as
  described in [DEVELOPMENT.md](DEVELOPMENT.md#writing-changesets).
- **`simbo-actions/*` updates are reviewed,** not merged automatically: the
  privileged jobs of this repository run these actions with the credentials of
  the app.
- **Auto-merge uses `GITHUB_TOKEN`,** so the merge starts no `checks` run on
  `main`. The checks ran on the pull request, the merge changes only workflow
  pins, and the weekly `security` run scans `main`. A token with more rights
  would need secrets in Dependabot workflows.
- Auto-merge requires that both the pull request and the event come from
  Dependabot (`github.actor`), and fails closed if the changed files cannot be
  read.
- **Updates of workflow pins get no changeset.** Dependabot pull requests are
  exempt from the changeset requirement; they release no action and are listed
  in the Git history.

## Vulnerability, Secret, and License Checks

| Check                                  | Tool                                                                                                               | Scope                                   | Runs                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Vulnerabilities and malicious packages | [osv-scanner](https://github.com/google/osv-scanner) via Google's reusable workflows                               | all dependencies in `pnpm-lock.yaml`    | `checks` (pull requests: new findings only; `main`), weekly `security`, locally                        |
| Licenses allowed anywhere              | osv-scanner (`--licenses`)                                                                                         | all dependencies                        | `checks`, weekly `security`, locally                                                                   |
| Secrets                                | [Gitleaks](https://github.com/gitleaks/gitleaks) via [`gitleaks-scan`](actions/gitleaks-scan/README.md)            | new commits; the whole Git history      | `checks` (pull requests, `main`: their commits), weekly `security` (history), locally, pre-commit hook |
| Licenses allowed in bundled code       | [pnpm-license-check](https://npmjs.com/package/@simbo/pnpm-license-check-cli) with `pnpm-license-check.config.yml` | production dependencies of every action | `checks`, locally                                                                                      |
| License file, README sections          | `tooling/bin/check-actions.ts`, which also checks the license lists                                                | every action                            | `checks`, locally                                                                                      |

The osv-scanner workflows upload their results to code scanning.  
On pull requests, only findings that the pull request adds fail.  
The pull request variant `vulnerabilities (new findings) / osv-scan` is a
required check and blocks the merge.  
The scan on `main` blocks the release instead: the release is dispatched only
after it passed. It is not a required check, because required checks are
evaluated on pull requests, where its reusable call is skipped and reports only
as `vulnerabilities`.

The scan job has no secrets and only `contents: read` and
`security-events: write`.  
Remaining risk: Google's workflow runs a Docker image referenced by tag, not by
digest. It is accepted because the job cannot write code or reach secrets (see
[STANDARDS.md](STANDARDS.md), "strictness follows permissions").

`gitleaks-scan` runs in the job `checks` on the commits of the pull request or
push, and weekly in `security` on the whole history, so that new rules of a
newer Gitleaks version also check old commits.  
Both use the published action, pinned by SHA, so that a pull request cannot
change the scanner that checks it.  
It reports findings as annotations and in the job summary, with secrets
redacted.  
False positives go into `.gitleaksignore`.

The allowed licenses appear in `package.json` and in the workflows;
`pnpm run check:actions` checks that they match.

[OpenSSF Scorecard](https://scorecard.dev/) rates the security practices of the
monorepo in the workflow `scorecard`: weekly, on every push to `main`, and when
a ruleset changes.  
It uploads its results to code scanning and publishes the score on
scorecard.dev.  
Publishing requires a job without scripts and with no write permissions except
`id-token` and `security-events`.  
The action repositories are not rated: they have no workflows and only generated
content.

Accepted findings of Scorecard are dismissed in code scanning as "won't fix",
with the reason as comment:

| Check             | Reason                                                                                                                                                                                                               | Revisit when                                                                  |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Code-Review       | The only maintainer cannot approve their own pull requests; every pull request is read before the merge.                                                                                                             | a second maintainer joins                                                     |
| Branch-Protection | Required approvals or code owner reviews would block every merge and the Dependabot auto-merge; the next tier of the check requires at least one required reviewer.                                                  | a second maintainer joins                                                     |
| Fuzzing           | The actions parse only inputs from the calling workflow, Git, the GitHub API, and Gitleaks; whoever controls them already controls the workflow. The parsers are small and covered by tests, so fuzzing adds little. | an action parses third-party content, such as pull request bodies or comments |

Accepted findings of osv-scanner are listed in
[`osv-scanner.toml`](osv-scanner.toml), each with a reason and an expiry date.  
The own `@simbo` packages have permanent license overrides there instead: all
are MIT, and deps.dev, where osv-scanner takes licenses from, lists new versions
only hours to days after their release.  
Security fixes of indirect dependencies are set as `overrides` in
[`pnpm-workspace.yaml`](pnpm-workspace.yaml).

## Rate Limits

All API requests of release and publish run as `simbo-actions[bot]` and share
its rate limits, also across parallel runs.  
Settings of action repositories are written only where they differ, to save
write requests.

All actions create their API client with `createOctokit` from the published
package `@simbo/github-actions-octokit`, which uses the official plugin
`@octokit/plugin-throttling`: requests that hit a rate limit wait as long as
GitHub asks for and are retried up to 4 times.

## Marketplace

Every published action can be listed in the
[GitHub Marketplace](https://github.com/marketplace?type=actions).  
Listing is a manual step after a release (edit the release, "Publish this Action
to the GitHub Marketplace"); not every patch version needs to be listed.

The names of the actions are free in the Marketplace, and the action
repositories meet its requirements: one `action.yml` at the root, no workflow
files.

## Node.js Runtime

The GitHub Actions runner sets the Node.js version: actions run with the runtime
named in `action.yml` (`using: node24`), and the runner offers only specific
versions.

Development and CI use the same major version (`.nvmrc`, `engines`,
`@types/node`), so that code and types match the runtime.  
When the runner offers a new runtime, all actions move to it together, each in a
major version; see [MAINTAINING.md](MAINTAINING.md).

## Design Decisions

- **One publish run per tag.** Why: every action publishes independently and can
  be re-run on its own.  
  Large releases share rate limits; a matrix with `max-parallel` is the option
  if that becomes a problem.
- **Commits and tags via the API.** Why: commits by a GitHub App are verified
  only when GitHub creates them; tags created one by one each trigger their own
  event.
- **Unsigned tag objects.** Why: GitHub creates no signed tag objects, neither
  for a GitHub App nor with a token; this was tested. Signed tags would have to
  be created locally with a key bound to a user, including its verification,
  which is too much for the release process.  
  The tags point to verified commits, are protected by rulesets, and users pin
  by commit SHA; checksums and build provenance verify the release assets.
- **Repositories created with `auto_init`.** Why: the initial commit is created
  by GitHub and verified.  
  Creating repositories from a template repository is an option if they should
  start with fixed files; settings and rulesets would still be applied by the
  publish process.
- **One `LICENSE.md` per action.** Why: the copyright year is the year an action
  was first published; a shared file would change the year of older actions.
- **Settings enforced on every publish.** Why: action repositories are
  generated; drift is corrected automatically instead of documented.
- **The release process uses its latest published actions, pinned by SHA.** Why:
  the code that runs with the credentials is a reviewed, attested release, not a
  build of the same run. Every release still exercises the actions, because the
  pins follow the releases through Dependabot.  
  Bootstrap: the very first release had no published actions yet and used the
  ones built in the same run; the following commit switched to the published
  ones. A broken release of an own action is handled by pinning back, see
  [MAINTAINING.md](MAINTAINING.md#broken-action-in-the-release-process).
- **Separate jobs for build and credentials.** Why: steps of one job share the
  runner, so a process started by a dependency in an earlier step could read
  secrets of a later step. A job without secrets builds; a job without npm code
  uses the credentials.
- **No reusable workflows across repositories.** Why: actions are versioned,
  tested, and pinned like any dependency; workflows stay in each repository and
  readable on their own.  
  Within this repository, a workflow may call another one to keep it readable:
  `checks` calls `smoke-tests`, at the same commit, so nothing needs a pin and
  the release waits for the smoke tests.  
  Reusable workflows of trusted publishers are used in read-only jobs, such as
  Google's osv-scanner workflows.
- **YAML for configuration.** Why: it allows comments that explain a setting
  next to it. It is read strictly, without duplicate keys, anchors, aliases, or
  tags, so that every value is what the file shows; JSON stays valid YAML.  
  Configurations of tools that require JSON stay JSON, for example
  `.changeset/config.json`.
- **Bundles without source maps.** Why: a map would roughly double what every
  job downloads for an action, about 165 to 255 kB compressed on top of a bundle
  of 155 to 215 kB, for stack traces that only matter when a run fails; the
  error message usually suffices.  
  The runner starts `dist/index.js` without `--enable-source-maps`, and enabling
  maps inside the bundle has no effect on the bundle itself, so it would also
  need a separate loader as entry. Building with `minify: false` is the cheaper
  option if readable stack traces become necessary.
- **Shared code in published packages.** The API client, the entry point, the
  input parsers, and the Git helpers come from published `@simbo` packages
  (`@simbo/github-actions-octokit`, `@simbo/github-actions-utils`,
  `@simbo/git-exec`). Why: an unpublished shared workspace package has no
  version, changelog, or release of its own; published packages are bundled like
  any other dependency, and an update releases the actions that bundle it.

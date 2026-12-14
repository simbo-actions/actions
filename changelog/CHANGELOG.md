# changelog

## 0.2.44

### Patch Changes

- bc90902: Split the workflow `smoke-tests` into one called workflow per action
  and kind of test.

  - `smoke-tests.yml` builds the actions, creates the sandbox if it is missing,
    removes the leftovers of finished runs in the new job `sandbox-cleanup`, and
    calls `smoke-test-<action>.yml` for the read-only tests and
    `smoke-test-<action>-sandbox.yml` for the write tests.
  - Decide once, in the job `build`, whether the write tests run; the cleanup
    and the write tests wait for a successful build.
  - Only the workflows of the write tests get the key of the sandbox app; the
    job that applies the repository settings to the sandbox no longer needs
    `actions: read`, and its token no longer requests `contents: write`.
  - The tests themselves are unchanged; their checks are now named
    `smoke-tests / <job> / test`.
  - Update the docs on smoke tests and on adding an action.

## 0.2.43

### Patch Changes

- 1a9387b: Keep the license overrides of the own packages in `osv-scanner.toml`
  in line with the lockfile.

  - Add `@simbo/git-temporary-worktree` and `@simbo/sha256sums`, which updated
    `@simbo` packages now depend on.

- 1a9387b: Update the dependencies where the published actions stay the same.

  - `@changesets/cli` to ^3.2.0
  - `@mdn/browser-compat-data` to ^8.1.13
  - `@simbo/cspell-config` to ^3.1.6
  - `@simbo/git-changes` to ^4.1.16
  - `@simbo/git-repository` to ^2.5.0
  - `@types/node` to ^24.19.5
  - `eslint` to ^10.17.0
  - `p-map` to ^7.1.2
  - `rollup` to ^4.70.2
  - The locked indirect dependencies to the newest versions within their ranges

- 1a9387b: Update pnpm to 12.29.0.

## 0.2.42

### Patch Changes

- 57fc424: Update `@simbo/rollup-github-actions-config` to ^3.0.4, which
  suppresses the warnings about top-level `this` in `@actions/*` packages during
  builds.

## 0.2.41

### Patch Changes

- aa4d249: Keep the license overrides of the own packages in `osv-scanner.toml`
  in line with the lockfile.

  - Add `@simbo/github-utils`, which the actions now depend on.
  - Remove `@simbo/github-repository`, which is no longer installed.

- aa4d249: Update the `@simbo` packages where the published actions stay the
  same.

  - `@simbo/github-actions-report` to ^1.2.0
  - `@simbo/github-actions-utils` to ^2.0.0

## 0.2.40

### Patch Changes

- 57123aa: Remove the suffix "(GitHub Action)" from the titles in the list of
  actions in the organization profile.

  - The titles of the READMEs now arrive as plain text, so the suffix was no
    longer matched.

- 57123aa: Rearrange the organization profile: "How It Works" and "Usage" come
  before the list of actions.

  - The link "How this fits together" is gone, since the section follows the
    introduction directly.
  - The actions are no longer list items; horizontal rules separate them, after
    the sentence with their number and after the last one.
  - Where issues, questions, and contributions go is at the end of the page,
    after the list.

- 57123aa: Test the entries of the list of actions in the organization profile.

  - The functions move from `actions-list.config.ts` to
    `tooling/src/actions-list.ts`, which the config uses.

## 0.2.39

### Patch Changes

- c691af0: Update development dependencies.

  - `@simbo/monorepo-packages-list-cli` ^3.0.17
  - `@simbo/platform-check-cli` ^2.0.4
  - `@simbo/pnpm-license-check-cli` ^1.0.9

## 0.2.38

### Patch Changes

- 7e87905: Take the output `prerelease-id` of parse-release-tag from
  `prereleaseId` of `@simbo/release-tag` instead of an own function.
- 7e87905: Check commit SHAs in signed-commit with `isCommitSha()` of
  `@simbo/github-actions-utils` instead of an own pattern.

## 0.2.37

### Patch Changes

- 1916094: Shorten the file lists in the messages of changesets-required with
  `truncateList()` of `@simbo/github-actions-report` instead of an own function.

## 0.2.36

### Patch Changes

- fe05177: Check HTTP statuses with `HTTP_STATUS` and `hasStatus()` of
  `@simbo/github-actions-octokit` in apply-repository-settings, signed-commit,
  and staged-release, instead of own constants.
- fe05177: Replace the own `RepositoryRef` interfaces of signed-commit and
  staged-release with the type `Repository` of `@simbo/github-actions-utils`.

## 0.2.35

### Patch Changes

- 09d987a: Add a license override to `osv-scanner.toml` for
  `@simbo/github-tags`.

## 0.2.34

### Patch Changes

- 5b5c9ed: Add license overrides to `osv-scanner.toml` for the new own packages.

  - `@simbo/github-actions-report`
  - `@simbo/github-actions-tool-install`
  - `@simbo/github-event-commits`
  - `@simbo/sarif`

## 0.2.33

### Patch Changes

- 0e7997f: Update development dependencies.

  - `@simbo/monorepo-packages-list-cli` ^3.0.16
  - `@simbo/platform-check-cli` ^2.0.3
  - `@simbo/pnpm-license-check-cli` ^1.0.8
  - `rollup` ^4.70.2
  - Indirect dependencies in the lockfile.

## 0.2.32

### Patch Changes

- 841d8e9: Update development dependencies.

  - `@simbo/eslint-config` ^7.0.2
  - `@simbo/git-fixture` ^1.0.6
  - `@simbo/monorepo-packages-list-cli` ^3.0.15
  - `@simbo/pnpm-license-check-cli` ^1.0.7
  - `@simbo/rollup-github-actions-config` ^3.0.3
  - `cspell` ^10.7.0
  - `prettier` ^3.10.2
  - `rollup` ^4.70.1
  - `turbo` ^2.11.14
  - Indirect dependencies in the lockfile, among them `@simbo/monorepo-utils`
    5.0.0.

- 841d8e9: Update `@simbo/platform-check-cli` to ^2.0.2.

  - It loads TypeScript and its data from the repository, so `typescript` ^6.0.3
    and `@mdn/browser-compat-data` ^8.1.12 are devDependencies of the root.
  - `platform-check.config.yml` limits the check to the Node.js preset of
    `@simbo/tsconfig`; the browser and universal presets would also need
    `web-features`.

- 841d8e9: Update pnpm to 12.28.0.

## 0.2.31

### Patch Changes

- f0214f3: Override the license of the own `@simbo` packages in
  `osv-scanner.toml` as MIT.

  - osv-scanner takes licenses from deps.dev, which lists new versions only
    hours to days after their release and reports them as `UNKNOWN` until then.
  - The overrides are permanent and name every package, since osv-scanner does
    not match names by pattern.

## 0.2.30

### Patch Changes

- 3d3ddb8: Remove the custom words from `cspell.yml`, as the dictionaries of
  `@simbo/cspell-config` now include them.
- 3d3ddb8: Update dependencies.

  - `@simbo/cspell-config` ^3.1.4
  - `@simbo/monorepo-packages-list-cli` ^3.0.12
  - `@simbo/platform-check-cli` ^1.1.7
  - `@simbo/pnpm-license-check-cli` ^1.0.4
  - `rollup` ^4.69.2
  - Indirect dependencies in the lockfile, among them `eslint-plugin-jsdoc`
    65.6.3 and `globals` 17.15.0.

## 0.2.29

### Patch Changes

- d5160df: Add `pnpm run check:platform` to check whether the Node.js and
  ECMAScript targets of the monorepo are still current.

  - Uses `@simbo/platform-check-cli` ^1.1.6, configured in
    `platform-check.config.yml`.
  - Node.js 22 and 26 are dropped release lines, as the actions run on the
    `node24` runtime of the runner.
  - Runs on demand, as described in the new runbook "Platform Targets" in
    MAINTAINING.md; it is not part of `preflight` or CI.

## 0.2.28

### Patch Changes

- 658d186: Raise the test timeout of `signed-commit` to 15 seconds, as its Git
  tests can exceed the default of 5 seconds under load.

## 0.2.27

### Patch Changes

- 560e094: Set the expiry dates of accepted osv-scanner findings with
  `effectiveUntil`, which replaces the deprecated `ignoreUntil`.

## 0.2.26

### Patch Changes

- 0182cd7: Name `@simbo/git-fixture` in DEVELOPMENT.md for tests that run Git,
  instead of the removed local fixture of `signed-commit`.
- 0182cd7: Remove the temporary exclusion of `write-package` 8.0.0 from the
  minimum release age, as the version has passed it.
- 0182cd7: Update dependencies.

  - `@simbo/accessible` ^3.0.1
  - `@simbo/commitlint-config` ^3.0.2
  - `@simbo/cspell-config` ^3.1.3
  - `@simbo/eslint-config` ^7.0.1
  - `@simbo/git-changes` ^4.1.6
  - `@simbo/git-fixture` ^1.0.5
  - `@simbo/github-actions-octokit` ^1.0.3
  - `@simbo/github-actions-utils` ^1.1.2
  - `@simbo/monorepo-packages-list-cli` ^3.0.11
  - `@simbo/pnpm-license-check-cli` ^1.0.3
  - `@simbo/prettier-config` ^4.0.1
  - `@simbo/rollup-github-actions-config` ^3.0.2
  - `@simbo/tsconfig` ^5.0.1
  - Locked indirect dependencies, within their ranges

## 0.2.25

### Patch Changes

- 60c0641: Check the licenses of the bundled dependencies with
  `pnpm-license-check` instead of `license-checker-rseidelsohn`.

  - `@simbo/pnpm-license-check-cli` reads the licenses from `pnpm licenses list`
    and evaluates SPDX expressions: an `AND` or a `WITH` exception no longer
    passes just because it contains an allowed license.
  - The allowed licenses and the checked workspaces move to
    `pnpm-license-check.config.yml`.
  - `@npmcli/arborist`, `pacote`, `node-gyp`, `tar` 7, and `glob` 13 leave the
    lockfile, so their 18 accepted osv-scanner findings are removed.

## 0.2.24

### Patch Changes

- 6537a69: Create the temporary Git repositories of the tests with
  `@simbo/git-fixture`.

  - The tests of `signed-commit` and `gitleaks-scan` no longer have their own
    fixture helpers.

- 6537a69: Stop checking for identical copies of the Octokit client, which the
  actions now take from `@simbo/github-actions-octokit`.

  - `check-actions` no longer compares `create-octokit.ts` across the actions.
  - `ARCHITECTURE.md`, `DEVELOPMENT.md`, and the roadmap describe the shared
    packages instead of the copies.

## 0.2.23

### Patch Changes

- 76db62f: Accept new osv-scanner findings in development tools that are not
  bundled and have no usable fix.

  - `tar` 7 via `license-checker-rseidelsohn`: the license check does not
    extract archives; the fixes are only in tar 8.
  - `glob` 13 (unlimited brace expansion in `ignore` patterns) and `minimatch`
    10 (`escape()` output): only patterns of this repository are matched; the
    fixes are only in the next majors.
  - Remove the accepted glob finding that the updated `glob` no longer reports.
  - The new entries expire on 2027-03-02.

- 76db62f: Add a runbook for updating all npm dependencies at once.

  - `MAINTAINING.md` describes the steps from `ncu:patch` to `ncu:latest`, then
    `pnpm update -r` for the locked indirect dependencies, `pnpm audit`, and the
    changesets by comparing the bundles.
  - `ncu:latest` also skips `typescript`, which follows the peer ranges of
    `@simbo/tsconfig` and `typescript-eslint`.
  - The `ncu` scripts skip `pnpm`, which is updated on its own through
    `packageManager`.

- 76db62f: Pass optional arguments as an options object, as
  `unicorn/prefer-options-parameter` of `@simbo/eslint-config` 7 requires.

  - `SettingsClient.readAll()` in `apply-repository-settings` takes `key` and
    `parameters` in one options object.
  - The test helper `setup()` of `signed-commit` requires its inputs.

- 76db62f: Stop expecting circular dependencies of `execa` when bundling
  `signed-commit`.

  - `@simbo/git-changes` 4.1 no longer depends on `execa`, so its warnings no
    longer occur.

- 76db62f: Update development dependencies.

  - `@simbo/eslint-config` to ^7.0.0 and `@simbo/tsconfig` to ^5.0.0
  - `@changesets/cli` to ^3.1.0, `@commitlint/cli` to ^21.3.0, `cspell` to
    ^10.6.0, `eslint` to ^10.16.0 and `rollup` to ^4.69.1
  - `@simbo/commitlint-config` to ^3.0.1, `@simbo/cspell-config` to ^3.1.1 and
    `@simbo/monorepo-packages-list-cli` to ^3.0.9
  - `@types/node` to ^24.19.4 and pnpm to 12.25.1
  - `@simbo/stringify-error` to ^3.1.0 in `gitleaks-scan`, without a change to
    its bundle
  - All locked dependencies to the newest versions within their ranges.
  - `write-package` 8.0.0 is excluded from the minimum release age until
    2026-12-02T15:30Z, as `@simbo/monorepo-packages-list-cli` 3.0.9 requires it.

- 76db62f: Run the workflows with the latest releases of the own actions.

  - `apply-repository-settings` 1.0.6, `floating-version-tags` 1.0.5,
    `gitleaks-scan` 1.0.4, `signed-commit` 2.0.2 and `staged-release` 1.0.5

## 0.2.22

### Patch Changes

- 268663f: Leave source maps and declarations to the shared Rollup
  configuration.

  - The `tsconfig.build.json` of every action no longer sets `declaration`,
    `sourceMap`, and `inlineSources` to `false`.
  - `@simbo/rollup-github-actions-config` 3.0.1 disables them for the TypeScript
    plugin itself; the bundles stay the same.

- 268663f: Require Node.js 24.15.0 or a later 24.x release for development.

  - `engines.node` is `^24.15.0` in the root, `changelog`, and `tooling`.
  - The shared `@simbo` packages need Node.js 24.15.0 or later; the upper bound
    keeps development on the major version the actions run with.
  - `.nvmrc` stays at 24.21.0, which meets it.

- 268663f: Update development dependencies.

  - `@simbo/commitlint-config` to ^3.0.0
  - `@simbo/cspell-config` to ^3.0.0
  - `@simbo/eslint-config` to ^5.0.0
  - `@simbo/monorepo-packages-list-cli` to ^3.0.1
  - `@simbo/prettier-config` to ^4.0.0
  - `@simbo/rollup-github-actions-config` to ^3.0.1
  - `@simbo/tsconfig` to ^3.0.1
  - `@vitest/coverage-v8` to ^5.1.2
  - `vitest` to ^5.1.2

## 0.2.21

### Patch Changes

- 4437c69: Keep the original error when `create-dependency-changeset` cannot
  remove its worktree.

  - A failed `git worktree remove` only warns; the script then deletes the
    folder and prunes the worktree.
  - Before, the failed removal replaced the original error, for example of
    `git worktree add`, and left the folder behind.

- 4437c69: Run the independent steps of the tooling scripts in parallel.

  - `create-dependency-changeset` lists the production packages of all actions
    and reads the dependencies of all workspaces at the same time, in the commit
    and in its parent.
  - `check-actions` reads the files of all actions and all workflows at the same
    time; the license check does the same per action. The problems keep their
    order.

## 0.2.20

### Patch Changes

- 043ce4c: Document that the release tags point to verified commits without a
  signature of their own.

  - The runbooks for Dependabot updates and for a broken action in the release
    process check for a tag on a verified commit instead of a verified tag.
  - The design decisions in `ARCHITECTURE.md` explain why tag objects stay
    unsigned.

## 0.2.19

### Patch Changes

- d9eb516: Document the decision against source maps for the logs of the
  actions.

  - The entry moves from the roadmap to the design decisions in
    `ARCHITECTURE.md`.
  - A map would roughly double the download of every action for little gain.

## 0.2.18

### Patch Changes

- 4e0746b: Allow the license `PSF-2.0` for development tools.

  - `argparse` 3, which `js-yaml` 5 pulls in for ESLint and the actions list,
    uses it; `argparse` 2 used `Python-2.0`.
  - The scanner calls in `check:vulnerabilities`, `checks` and `security` and
    the table in `STANDARDS.md` list it.

- 4e0746b: Plan source maps for the logs of the actions in the roadmap.
- 4e0746b: Update development dependencies.

  - `@simbo/commitlint-config` to ^2.0.2
  - `@simbo/cspell-config` to ^2.2.0
  - `@simbo/monorepo-packages-list-cli` to ^2.0.3
  - `@simbo/prettier-config` to ^3.0.2
  - `@simbo/rollup-github-actions-config` to ^2.0.1
  - `@simbo/tsconfig` to ^2.1.0
  - `@vitest/coverage-v8` to ^5.1.1
  - `cspell` to ^10.5.2
  - `eslint` to ^10.15.0
  - `prettier` to ^3.10.1
  - `rollup` to ^4.68.8
  - `turbo` to ^2.11.13
  - `vitest` to ^5.1.1

- 4e0746b: Update `@simbo/eslint-config` to ^4.0.0 in all actions and `tooling`.

  - Its Node.js preset reports synchronous APIs with `n/no-sync`; the Git
    helpers of the tests in `gitleaks-scan` and `signed-commit` and the script
    `create-dependency-changeset` use `promisify(execFile)` instead of
    `execFileSync`.
  - `create-dependency-changeset` lists the production packages per action, the
    lockfiles of both commits in parallel.
  - Its Unicorn rules since 3.3.0 replace repeated comparisons in the `dry-run`
    validation of `apply-repository-settings` with `includes`, without a change
    in behavior.

## 0.2.17

### Patch Changes

- 8988136: Require annotated release tags in STANDARDS.md.

  - Only commits are required to be verified; tags are not signed, because
    GitHub does not sign tag objects created via the API.
  - Release tags are annotated tags with the message `Release <tag>`; older
    release tags in action repositories stay lightweight.

- 8988136: Create the version tags as annotated tags with `signed-commit`
  v2.0.0.

  - Release and Publish set `tag-message: Release {tag}`, so every version tag
    in the monorepo and in the action repositories names its release, for
    example `Release signed-commit/v2.0.0`.
  - Checks and Publish Organization use `signed-commit` v2.0.0 as well; they
    create no tags.
  - ARCHITECTURE.md describes the version tags; older version tags in the action
    repositories stay lightweight, because their releases are immutable.

## 0.2.16

### Patch Changes

- 3f31295: Cover both tag types in the smoke tests of `signed-commit`.

  - The first commit gets an annotated tag with `tag-message`; the test checks
    the tag object, the commit it points to, and its message.
  - The tag on the head without a commit is lightweight and points to the
    commit.

## 0.2.15

### Patch Changes

- 2f92c41: Document the accepted findings of OpenSSF Scorecard.

  - ARCHITECTURE.md lists the checks Code-Review, Branch-Protection, and
    Fuzzing, dismissed in code scanning as "won't fix", each with its reason and
    the condition to revisit it.

## 0.2.14

### Patch Changes

- 24152e3: Use the published actions in the workflows instead of building them
  in the same run.

  - Release no longer builds `signed-commit`; its release job has used the
    published action since the bootstrap.
  - Checks and Security scan for secrets with the published `gitleaks-scan`,
    pinned by SHA, so that a pull request cannot change the scanner that checks
    it. In Checks, the scan runs before any npm code; Security needs no pnpm,
    Node.js, or build any more.
  - Only the smoke tests still use the actions built in the same run.

## 0.2.13

### Patch Changes

- 5d96c94: Remove the unused osv-scanner ignore for `deepmerge`
  (`GHSA-gcqx-w48m-w2h4`).

  - osv-scanner no longer reports the advisory for the locked version, so the
    entry in `osv-scanner.toml` had no effect.

- 5d96c94: Set up pnpm, Node.js, and the dependencies with `pnpm/setup` in the
  workflows.

  - One step replaces `pnpm/action-setup`, `actions/setup-node`, and the install
    step; it reads the Node.js version from `.nvmrc` and installs with
    `require-lockfile: true`, like `--frozen-lockfile` before.
  - The pnpm store is cached in the same jobs as before: Checks, Security, and
    Smoke Tests; Release, Publish, and the changeset for dependency updates
    still run without it.
  - The check for privileged jobs also rejects `pnpm/setup`.
  - The Actions policy of the organization allows `pnpm/setup` instead of
    `pnpm/action-setup`.

## 0.2.12

### Patch Changes

- 4276fab: Leave local worktrees of Claude Code out of the formatting check.

  - Prettier ignores `.claude/worktrees/`, so `pnpm run preflight` checks only
    the files of the repository, not the copies in local worktrees.

- 4276fab: Release and publish only the commit that passed the checks, not the
  current `main`.

  - The workflow `checks` passes the checked SHA to the release and dispatches
    it only in the repository of `simbo-actions`.
  - The workflow `release` checks out `main` and fails if it is no longer at the
    checked SHA, before running any code; the release of the later commit takes
    over.
  - The workflow `release` dispatches `publish-organization` with the SHA of the
    release commit, instead of a publish on every push to `main`.
  - The workflow `publish-organization` checks the SHA, publishes that commit,
    and skips manual runs.

## 0.2.11

### Patch Changes

- df7426f: Document governance, the roadmap, and the security response, and show
  the OpenSSF badges.

  - GOVERNANCE.md describes decisions, roles, access to sensitive resources, and
    how access is granted; ROADMAP.md the plans until the end of 2027.
  - SECURITY.md acknowledges reports within 14 days and describes the steps up
    to a coordinated disclosure within 90 days.
  - The README shows the badges of OpenSSF Best Practices, Baseline, Scorecard,
    and the checks, and starts with a quick start.
  - STANDARDS.md requires the response time and the badges; the section
    "Targets" is gone.

- df7426f: Require no approval on `main` while the project has one maintainer.

  - The ruleset "Main Branch" still requires a pull request and the checks; only
    maintainers can merge, so every pull request from someone else is read
    before the merge.
  - With a second person with write access, it requires one approval of the last
    push again.
  - The workflow `automerge` keeps approving low-risk updates, so that automatic
    merges keep working then.

## 0.2.10

### Patch Changes

- 4f07bdb: Approve low-risk Dependabot updates before merging them
  automatically.

  - The workflow `automerge` approves minor and patch updates of trusted
    publishers, since the ruleset "Main Branch" requires an approval.
  - All other Dependabot pull requests still need the approval of a maintainer.

- 4f07bdb: Make every change on a branch and merge it as a pull request.

  - Branches are named by the type of the change: `feat/`, `fix/`, `docs/`,
    `ci/`, or `chore/`; nobody pushes to `main` directly.
  - The ruleset "Main Branch" requires one approval of the last push and
    dismisses stale approvals; organization admins bypass it only when merging a
    pull request.

## 0.2.9

### Patch Changes

- bf99636: Rate the monorepo with OpenSSF Scorecard.

  - The workflow `scorecard` runs weekly, on every push to `main`, and when a
    ruleset changes.
  - It uploads the results to code scanning and publishes the score on
    scorecard.dev.
  - The Actions policy of the organization allows `ossf/scorecard-action`.

## 0.2.8

### Patch Changes

- 81ecb65: Update `@types/node` to ^24.19.2.

## 0.2.7

### Patch Changes

- 0046d06: Take over the changesets of merged npm updates by the names the
  script writes.

  - The workflow `checks` looked for `dependency-updates-*.md`, but the script
    writes `update-dependencies-*.md` and
    `update-development-dependencies-*.md`; the job would have failed after the
    first merged npm update.
  - It accepts one or two changesets: one for the actions with changed bundled
    dependencies, one for all other dependencies.

## 0.2.6

### Patch Changes

- 6f53dba: Keep every changelog about its own package.

  - "Writing Changesets" in DEVELOPMENT.md allows a changeset for several
    packages only if its text is true for each of them on its own, without
    naming the others.
  - The entries of version 1.0.3 of `floating-version-tags`,
    `github-app-bot-user`, and `staged-release` describe only their own change;
    the corrected changelogs ship with their next release.

- d50f842: Update all own actions in one Dependabot pull request.

  - The group `simbo-actions` no longer splits by dependency; a release that
    updates several actions brings one pull request instead of one per action.
  - The own actions are pinned only in the workflows, in one directory, so the
    group needs no split by directory.

## 0.2.5

### Patch Changes

- d24c36e: Check the descriptions of the actions in `check:actions`.

  - The description in `action.yml` is a single line of at most 124 characters,
    the limit of the GitHub Marketplace.
  - `package.json` has the same description, and the README starts with it,
    apart from links and code spans.

- f717a9e: Describe the behavior of the Marketplace form in the runbook
  "Marketplace Listing".

  - Listing works for immutable releases; saving a release that is still mutable
    makes it immutable.
  - The form requires a description of fewer than 125 characters, which
    `check:actions` ensures.
  - If the form reports errors without showing any, save again.

## 0.2.4

### Patch Changes

- 88607f4: Request the Dependabot updates after a release in the runbook
  "Dependabot Pull Requests".

  - "Check for updates" for `github-actions` opens the pull requests for the new
    versions of own actions without waiting for the daily run.
  - The run and its log appear as the workflow "Dependabot Updates" in Actions.

## 0.2.3

### Patch Changes

- 9ac0cce: Document the Actions policy of the organization in the section "Trust
  Boundaries".

  - Only actions owned by GitHub and an allowlist of third-party actions can
    run, pinned by SHA.
  - A new third-party action needs an entry in the policy before its first run.

- 618bd7f: Switch on immutable releases in the action repositories and in
  `simbo-actions/.github`.

  - A published release and its tag are final; corrections are new patch
    versions.
  - The runbook "Failed Release" removes only versions whose release is still a
    draft.

- a779d0b: Turn off Actions in the action repositories and in
  `simbo-actions/.github`.

  - The repositories have no workflows.
  - The policy of the organization allows only selected actions, and GitHub
    rejected the previous repository setting `allowed_actions: all` with a
    conflict.

## 0.2.2

### Patch Changes

- 8d2d45c: Describe the repository of the organization profile as a collection
  published by an automated release process, as the new introduction does.
- fd876e4: Rewrite the introductions of the organization profile and the README
  with concrete statements about the standards and the release process.

## 0.2.1

### Patch Changes

- 50a66a7: Clarify which vulnerability scan blocks the merge and which blocks
  the release.
- 1e06401: Describe the approach of Simbo's Actions in the organization profile,
  the README, and the architecture.

  - A section "How It Works" in the organization profile and the README explains
    the constraints of GitHub Actions and how the monorepo separates source from
    distribution.
  - The architecture starts with "Approach" instead of "Why".
  - The section "About Simbo's Actions" of every action README comes from
    `tooling/about-section.md` and is checked by `check:actions`.

- 119b3af: Complete the documentation of changesets and required checks.

  - The troubleshooting entry for a missing changeset no longer suggests an
    empty changeset.
  - Document that Dependabot updates of workflow pins get no changeset.
  - Document why the vulnerability scan on `main` is not a required check.

- 5df5dde: Skip manual runs of the release workflow.

  - Only the dispatch by the checks on `main` starts a release, so a release
    cannot bypass failed checks.
  - Re-runs of a failed release still work, because they keep the actor of the
    original run.

- 7bea88e: Name the runs on `main` after their commit.

  - Release runs show the short SHA and the first line of the message of the
    checked commit.
  - Checks and Publish Organization runs on a push show the commit message.

- 850deaa: Remove the manual trigger of the publish workflow.

  - A failed publish is repeated by re-running its tag push run.
  - Resolves the code scanning alerts for cache poisoning: a manual run checked
    out a release tag in the cache scope of `main`.

## 0.2.0

### Minor Changes

- 89016b7: Run the published actions, pinned by SHA, in the release.

  - Release, publish, publish-organization, and the dependency changeset use the
    released `signed-commit`, `apply-repository-settings`, `staged-release`, and
    `floating-version-tags` instead of building them in the same run.
  - `check:actions` fails if a job with the environment `release` runs a local
    action.
  - A runbook in MAINTAINING.md describes how to pin back a broken action.

## 0.1.0

### Minor Changes

- fc755ad: Add the standard, architecture, development, and maintenance
  documentation.

  - STANDARDS.md defines the requirements every action and change meets.
  - ARCHITECTURE.md describes how actions are released and published, the GitHub
    Apps, tokens, and trust boundaries.
  - DEVELOPMENT.md and MAINTAINING.md describe how to change the actions and the
    recurring tasks, including how to write changesets.
  - Security policy, support, contributing guide, code of conduct, and issue and
    pull request templates.

- eeea40b: Add the content of the organization repository
  `simbo-actions/.github`.

  - The organization profile with the generated list of actions.
  - Default community files that point to this monorepo.

- 00f0f8e: Add the monorepo tooling.

  - `check:actions` checks license files, README sections, the note about the
    monorepo, identical Octokit clients, matching license lists, and that jobs
    with an environment run no npm code.
  - `create-dependency-changeset` adds the changesets for merged Dependabot
    updates of npm dependencies.
  - `actions-list` generates the list of actions in the organization profile.

- 8a0ee11: Add the workflows that check, test, release, and publish the actions.

  - `checks` builds, tests, lints, and scans every change for vulnerabilities,
    licenses, and secrets, and requires a changeset on pull requests.
  - `smoke-tests` runs the built actions against the GitHub API and writes in
    the repository `simbo-actions/sandbox` as the app `simbo-actions-sandbox`.
  - `release` integrates the changesets with a signed commit and tags every
    released action; `publish` and `publish-organization` publish them with
    build provenance to their own repositories, whose settings are kept as code.
  - Jobs with credentials run no npm code, and builds that are released use no
    cache.
  - Dependabot keeps actions and npm dependencies up to date.

- be34e76: Set up the monorepo for actions that are published to their own
  repositories.

  - pnpm workspaces with Turbo, strict TypeScript, ESLint, Prettier, CSpell, and
    commitlint from the shared `@simbo` configurations.
  - Changesets version every action independently.
  - A Git hook scans staged changes for secrets with Gitleaks.

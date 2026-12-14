# Simbo's Actions

A collection of GitHub Actions, each in its own repository and published from
one monorepo by an automated release process.

Every action follows the same standards and the same release process:

- **Built from source in CI.** Every release is built in the monorepo, committed
  as a verified commit, and published with checksums and build provenance.
- **Tags that only move forward.** A version tag `vX.Y.Z` never changes; the
  major tag `vX` is moved only by the release process.
- **Least privilege.** Every token is limited to the repository and the
  permissions that a step needs, and every action documents what it requires.
- **Tested and checked.** Strict TypeScript, at least 90 % test coverage,
  integration tests on GitHub, and scans for secrets and vulnerabilities.

## How It Works

GitHub runs an action from the repository and the ref that a workflow names.  
A JavaScript action ships its build in that repository, the Marketplace lists
one action per repository, and most workflows reference an action by a major tag
like `v1` that has to follow every release.

With many actions, this usually means one of two compromises:

- separate repositories, each with its own builds, tags, settings, and
  dependency updates;
- or one repository with all builds and prefixed tags, and no Marketplace
  listings.

Simbo's Actions keeps source and distribution apart:

- All actions are developed, tested, and released in the monorepo
  [`simbo-actions/actions`](https://github.com/simbo-actions/actions), under one
  set of standards and tooling.
- A release builds each action in CI and publishes it to its own repository: a
  verified commit, the version tag, a release with checksums and build
  provenance, and the major tag moved forward.
- The release process creates and configures these repositories; they accept no
  other changes.

The details are in the
[architecture](https://github.com/simbo-actions/actions/blob/main/ARCHITECTURE.md).

## Usage

Pin an action by the commit SHA of a release tag, with the version as a comment:

```yaml
- uses: simbo-actions/<action>@<SHA> # vX.Y.Z
```

For convenience, `@vX` follows the latest stable release of a major version.  
It moves only forward, only by the release process, but it can change; a SHA pin
cannot.

## Actions

<!-- PACKAGES -->

There are currently _**14**_ GitHub Actions in this organization.

---

### Apply Repository Settings

> A GitHub Action to apply repository settings, rulesets, labels, environments,
> and more from YAML, writing only what differs.

⚙️ **`simbo-actions/apply-repository-settings@<SHA> # v1.0.14`**

Latest Version: `1.0.14`

[Repository](https://github.com/simbo-actions/apply-repository-settings)  • 
[README.md](https://github.com/simbo-actions/apply-repository-settings/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/apply-repository-settings/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/apply-repository-settings/releases)

---

### Changelog Section

> A GitHub Action to read the release notes of one version from a Markdown
> changelog, like Changesets or Keep a Changelog.

⚙️ **`simbo-actions/changelog-section@<SHA> # v1.0.5`**

Latest Version: `1.0.5`

[Repository](https://github.com/simbo-actions/changelog-section)  • 
[README.md](https://github.com/simbo-actions/changelog-section/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/changelog-section/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/changelog-section/releases)

---

### Changesets Policy

> A GitHub Action to enforce a policy for changesets: valid, added when
> required, and never released twice.

⚙️ **`simbo-actions/changesets-policy@<SHA> # v1.0.0`**

Latest Version: `1.0.0`

[Repository](https://github.com/simbo-actions/changesets-policy)  • 
[README.md](https://github.com/simbo-actions/changesets-policy/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/changesets-policy/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/changesets-policy/releases)

---

### Changesets Required

> A GitHub Action to check whether a change needs a changeset and has one, with
> the rules of Changesets.

⚙️ **`simbo-actions/changesets-required@<SHA> # v1.0.7`**

Latest Version: `1.0.7`

[Repository](https://github.com/simbo-actions/changesets-required)  • 
[README.md](https://github.com/simbo-actions/changesets-required/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/changesets-required/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/changesets-required/releases)

---

### Changesets Status

> A GitHub Action to check whether changesets are present and valid, and what
> they release, with the rules of Changesets.

⚙️ **`simbo-actions/changesets-status@<SHA> # v1.0.9`**

Latest Version: `1.0.9`

[Repository](https://github.com/simbo-actions/changesets-status)  • 
[README.md](https://github.com/simbo-actions/changesets-status/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/changesets-status/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/changesets-status/releases)

---

### Floating Version Tags

> A GitHub Action to move floating version tags like v1 forward to a release,
> safely: forward only, never to prereleases.

⚙️ **`simbo-actions/floating-version-tags@<SHA> # v1.0.16`**

Latest Version: `1.0.16`

[Repository](https://github.com/simbo-actions/floating-version-tags)  • 
[README.md](https://github.com/simbo-actions/floating-version-tags/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/floating-version-tags/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/floating-version-tags/releases)

---

### GitHub App Bot User

> A GitHub Action to get the bot user of a GitHub App, with user ID, login,
> name, and email for Git.

⚙️ **`simbo-actions/github-app-bot-user@<SHA> # v1.0.13`**

Latest Version: `1.0.13`

[Repository](https://github.com/simbo-actions/github-app-bot-user)  • 
[README.md](https://github.com/simbo-actions/github-app-bot-user/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/github-app-bot-user/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/github-app-bot-user/releases)

---

### Gitleaks Scan

> A GitHub Action to scan the Git history for secrets with Gitleaks, from a
> pinned and checksum-verified binary, in one step.

⚙️ **`simbo-actions/gitleaks-scan@<SHA> # v1.0.13`**

Latest Version: `1.0.13`

[Repository](https://github.com/simbo-actions/gitleaks-scan)  • 
[README.md](https://github.com/simbo-actions/gitleaks-scan/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/gitleaks-scan/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/gitleaks-scan/releases)

---

### Parse Release Tag

> A GitHub Action to split a release tag like v1.2.3 or @scope/name/v1.2.3 into
> version and package by a tag template.

⚙️ **`simbo-actions/parse-release-tag@<SHA> # v1.0.5`**

Latest Version: `1.0.5`

[Repository](https://github.com/simbo-actions/parse-release-tag)  • 
[README.md](https://github.com/simbo-actions/parse-release-tag/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/parse-release-tag/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/parse-release-tag/releases)

---

### Signed Commit

> A GitHub Action to create signed commits and tags via the GitHub API, shown as
> verified.

⚙️ **`simbo-actions/signed-commit@<SHA> # v2.0.16`**

Latest Version: `2.0.16`

[Repository](https://github.com/simbo-actions/signed-commit)  • 
[README.md](https://github.com/simbo-actions/signed-commit/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/signed-commit/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/signed-commit/releases)

---

### Staged Release

> A GitHub Action to create a complete GitHub release: draft, assets, then
> publish. Works with immutable releases.

⚙️ **`simbo-actions/staged-release@<SHA> # v1.0.17`**

Latest Version: `1.0.17`

[Repository](https://github.com/simbo-actions/staged-release)  • 
[README.md](https://github.com/simbo-actions/staged-release/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/staged-release/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/staged-release/releases)

---

### Verify Package Archive

> A GitHub Action to verify an npm package archive against its SHA256SUMS and
> the expected package name and version.

⚙️ **`simbo-actions/verify-package-archive@<SHA> # v0.0.0`**

Latest Version: `0.0.0`

[Repository](https://github.com/simbo-actions/verify-package-archive)  • 
[README.md](https://github.com/simbo-actions/verify-package-archive/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/verify-package-archive/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/verify-package-archive/releases)

---

### Verify Release Assets

> A GitHub Action to download the assets of a published GitHub release, verified
> against GitHub's digests and SHA256SUMS.

⚙️ **`simbo-actions/verify-release-assets@<SHA> # v1.0.0`**

Latest Version: `1.0.0`

[Repository](https://github.com/simbo-actions/verify-release-assets)  • 
[README.md](https://github.com/simbo-actions/verify-release-assets/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/verify-release-assets/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/verify-release-assets/releases)

---

### Version Bumps

> A GitHub Action to find the packages whose version changed against a Git ref
> and build their release tags by a tag template.

⚙️ **`simbo-actions/version-bumps@<SHA> # v1.0.1`**

Latest Version: `1.0.1`

[Repository](https://github.com/simbo-actions/version-bumps)  • 
[README.md](https://github.com/simbo-actions/version-bumps/blob/main/README.md)  • 
[CHANGELOG.md](https://github.com/simbo-actions/version-bumps/blob/main/CHANGELOG.md)  • 
[Releases](https://github.com/simbo-actions/version-bumps/releases)

---

<!-- /PACKAGES -->

Issues, questions, and contributions go to the monorepo; see its
[standards](https://github.com/simbo-actions/actions/blob/main/STANDARDS.md) and
[security policy](https://github.com/simbo-actions/actions/blob/main/SECURITY.md).

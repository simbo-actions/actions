---
'changelog': patch
---

Replace custom scripts in the workflows with the published actions of this
organization, pinned by SHA.

- "Release" finds the bumped packages and their tags with `version-bumps`.
- "Publish" parses the release tag with `parse-release-tag` and reads the
  release notes with `changelog-section`.
- "Checks" requires a changeset in pull requests with `changesets-required`,
  which also requires the changeset to be valid and to release a package, and
  detects pending changesets on main with `changesets-status`, which fails on an
  invalid changeset before the release.
- Dependabot pull requests need no changeset, whatever files they change; the
  author and the actor of the run must both be Dependabot.
- ARCHITECTURE.md lists the own actions that the workflows use.

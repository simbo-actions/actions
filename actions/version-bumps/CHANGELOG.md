# version-bumps

## 1.0.1

### Patch Changes

- aa4d249: Update dependencies.

  - `@simbo/git-repository` to ^2.3.0
  - `@simbo/github-actions-report` to ^1.2.0
  - `@simbo/github-actions-utils` to ^2.0.0

## 1.0.0

### Major Changes

- b96c413: Find the packages whose version changed against a Git ref, and build
  their release tags by a tag template.

  - Finds the workspaces of a monorepo, optionally with its root package, or the
    single package of a repository.
  - Compares with any revision, for example `HEAD` after a bump in the working
    tree or `HEAD~1` after a merged version commit; new packages count as
    bumped.
  - Builds the tags with the template of `parse-release-tag` and outputs them
    ready for `signed-commit`, together with the bumped packages as JSON,
    including the prerelease ID for choosing an npm dist-tag.
  - Fails on lowered versions, duplicate tags, prereleases unless allowed, and,
    unless `fail-on-none` is `false`, when nothing is bumped; the job summary
    shows the bumps or the error.

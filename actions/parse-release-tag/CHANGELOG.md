# parse-release-tag

## 1.0.5

### Patch Changes

- aa4d249: Update dependencies.

  - `@simbo/github-actions-report` to ^1.2.0
  - `@simbo/github-actions-utils` to ^2.0.0

## 1.0.4

### Patch Changes

- c691af0: Update dependencies.

  - `@simbo/github-actions-utils` ^1.3.3
  - Indirect `@simbo` dependencies in the lockfile.

## 1.0.3

### Patch Changes

- cceff35: Write the job summary with `@simbo/github-actions-report`.

  - `code()`, `headerRow()`, and `statusLine()` replace the own markup; the job
    summary stays the same.
  - Remove the dependency `escape-html`.

## 1.0.2

### Patch Changes

- 0e7997f: Update dependencies.

  - `@simbo/github-actions-utils` ^1.3.2
  - `@simbo/release-tag` ^1.2.1
  - Indirect dependencies in the lockfile.

## 1.0.1

### Patch Changes

- 841d8e9: Update dependencies.

  - `@simbo/github-actions-utils` ^1.2.1
  - `@simbo/release-tag` ^1.2.0: it parses versions with `semver`, the version
    parser of npm.
  - Indirect dependencies in the lockfile, among them `undici` 6.29.2 with fixes
    for four security vulnerabilities.

  Versions with more than 256 characters now fail as invalid, as in npm.

## 1.0.0

### Major Changes

- d306ffa: Add the action `parse-release-tag` to split a release tag into
  version and package by a tag template.

  - The input `tag-format` takes a template with the placeholders `{name}`,
    `{slug}`, `{dir}`, and `{version}`, for example `v{version}` (default) or
    `{name}/v{version}` for scoped package names in monorepos.
  - Versions are strict SemVer 2.0.0; prereleases fail unless `allow-prerelease`
    is `true`.
  - The outputs are the tag, the version and its parts, `prerelease-id` for npm
    dist-tags, and the package name, slug, and folder.
  - Ambiguous tags, invalid parts, and invalid templates fail with a message
    that names the input; a run for a branch gets a hint to pass the tag.
  - The action needs no checkout, no token, and no permissions.

# parse-release-tag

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

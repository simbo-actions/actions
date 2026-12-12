# changelog-section

## 1.0.5

### Patch Changes

- b96c413: Show an invalid input in the job summary, like every other failure.

  - Before, an invalid input such as `heading-level: 9` failed the action with
    an empty job summary; the error was only in the log.
  - The README names the failure summary in "How It Works".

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
  - Indirect dependencies in the lockfile.

## 1.0.1

### Patch Changes

- 841d8e9: Update dependencies.

  - `@simbo/github-actions-utils` ^1.2.1
  - Indirect dependencies in the lockfile, among them `undici` 6.29.2 with fixes
    for four security vulnerabilities.

## 1.0.0

### Major Changes

- f578053: Read the section of one version from a Markdown changelog as release
  notes.

  - Changelogs of Changesets, Keep a Changelog, release-please,
    standard-version, git-cliff, and plain headings like `## v1.2.3`, including
    `Unreleased`.
  - Exact matching: `1.2.3` matches neither `1.2.3-rc.1` nor `1.2.30`; a leading
    `v` is ignored.
  - The body as written, as output and as a file for `body-file` of
    `simbo-actions/staged-release`, with the heading and version as outputs.
  - Fails on a missing, empty, or duplicate section, and shows the release notes
    in the job summary.

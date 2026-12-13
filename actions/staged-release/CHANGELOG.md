# staged-release

## 1.0.17

### Patch Changes

- aa4d249: Format the asset sizes in the job summary with `formatSize()` of
  `@simbo/github-actions-report`.

  - Sizes from 1 GiB are shown in GiB.
  - Rounding carries over to the next unit, for example 1048575 bytes are shown
    as `1.0 MiB` instead of `1024.0 KiB`.
  - Update `@simbo/github-actions-report` to ^1.2.0.

- aa4d249: Read the input `assets` with `parseList()` of
  `@simbo/github-actions-utils`.

  - Lines that end with a carriage return only are split as well.

- aa4d249: Read the body file and upload the assets by their resolved paths,
  checked with the shared helpers of `@simbo/github-actions-utils`.

  - After the check that a file is inside the workspace or the temporary
    directory of the runner, the action reads and uploads the file by its path
    with symbolic links resolved, so that the path cannot be replaced by a link
    after the check.
  - `GITHUB_WORKSPACE` must be set, as it is on every runner; the action no
    longer falls back to the current working directory.
  - Remove the dependency `is-path-inside`.

- aa4d249: Update `@simbo/github-actions-utils` to ^2.0.0.

## 1.0.16

### Patch Changes

- c04dc4c: Detect symbolic links and files among the assets with `getPathType()`
  of `@simbo/accessible`.

## 1.0.15

### Patch Changes

- c691af0: Update dependencies.

  - `@simbo/github-actions-utils` ^1.3.3
  - Indirect `@simbo` dependencies in the lockfile.

## 1.0.14

### Patch Changes

- cceff35: Write the job summary with `@simbo/github-actions-report`.

  - `code()`, `headerRow()`, and `statusLine()` replace the own markup; the job
    summary stays the same.
  - Remove the dependency `escape-html`.

## 1.0.13

### Patch Changes

- edba1cd: Escape the URLs of the links in the job summary.
- edba1cd: Upload assets and read `body-file` only from inside the workspace or
  the temporary directory of the runner.

  - A file elsewhere, also through a symbolic link in a parent directory, fails
    the action, so that no other file of the runner is published.

  Files outside of `GITHUB_WORKSPACE` and `RUNNER_TEMP` now fail the action;
  move them into the checkout or `RUNNER_TEMP` first.

## 1.0.12

### Patch Changes

- 7e87905: Parse the inputs `make-latest` and `if-released` with `parseOption()`
  of `@simbo/github-actions-utils`.

  - An invalid value is shown as given and the message adds that the options are
    case-insensitive, such as
    `Invalid input "make-latest": "Yes" (expected one of: true, false, legacy; case-insensitive).`

## 1.0.11

### Patch Changes

- 09d987a: Check that the tag exists with `ignoreNotFound()` of
  `@simbo/github-actions-octokit`.

  - A missing tag fails with the same message as before, without the error of
    the API as cause.

## 1.0.10

### Patch Changes

- 0e7997f: Update dependencies.

  - `@simbo/github-actions-octokit` ^1.2.0
  - `@simbo/github-actions-utils` ^1.3.2
  - Indirect dependencies in the lockfile.

## 1.0.9

### Patch Changes

- 841d8e9: Update dependencies.

  - `@simbo/github-actions-utils` ^1.2.1
  - Indirect dependencies in the lockfile, among them `undici` 6.29.2 with fixes
    for four security vulnerabilities.

## 1.0.8

### Patch Changes

- 3d3ddb8: Update `@simbo/github-actions-utils` to ^1.1.3.

  - It parses the input `repository` with `@simbo/github-repository`; the
    accepted `owner/repo` format and the error messages stay the same.

## 1.0.7

### Patch Changes

- 6537a69: Parse boolean inputs with `parseBoolean` from
  `@simbo/github-actions-utils`.

  - Boolean inputs accept `true`, `True`, `TRUE`, `false`, `False`, and `FALSE`,
    like `getBooleanInput` of `@actions/core`. Other spellings, such as `tRuE`,
    are no longer accepted.
  - An invalid value names all accepted values in the error message.

- 6537a69: Escape the text of the job summary with `escape-html` ^1.0.3 instead
  of an own function.

  - The output stays the same: `&`, `<`, `>`, `"` and `'` become HTML entities.

- 6537a69: Parse the input `repository` with `parseRepository` from
  `@simbo/github-actions-utils`.

  - If neither the input nor `GITHUB_REPOSITORY` is set, the error says so
    instead of reporting an invalid empty value.
  - The names `.` and `..` are rejected as repository names.

- 6537a69: Run the action with `runAction` from `@simbo/github-actions-utils`
  ^1.0.2.

  - A failure reports its message followed by one `Caused by:` line for each
    error in its cause chain.
  - The stack trace of a failure appears in the debug log.

- 6537a69: Create the GitHub API client with `@simbo/github-actions-octokit`
  ^1.0.2 instead of an own copy.

  - Requests that hit a rate limit still wait as long as GitHub asks for and are
    retried up to 4 times, with the same warnings.
  - `@actions/github` and `@octokit/plugin-throttling` are no longer direct
    dependencies; the package brings them.

## 1.0.6

### Patch Changes

- 76db62f: Update dependencies.

  - `@simbo/stringify-error` to ^3.1.0
  - `@octokit/request` to 10.0.19 and `@octokit/graphql` to 9.0.6, indirectly
    through `@actions/github`

## 1.0.5

### Patch Changes

- 268663f: Require Node.js 24.15.0 or a later 24.x release.

  - `engines.node` in `package.json` is `^24.15.0`.
  - The bundled `@simbo` packages need Node.js 24.15.0 or later; the upper bound
    follows the runtime `node24` the action runs with.
  - GitHub-hosted runners provide it.

- 268663f: Update `@simbo/stringify-error` to ^3.0.0.

## 1.0.4

### Patch Changes

- 4e0746b: Update `@simbo/stringify-error` to ^2.0.1.

## 1.0.3

### Patch Changes

- f7dcbdc: Quote the description in `action.yml` to match `package.json` and the
  README.

## 1.0.2

### Patch Changes

- 8d2d45c: Call Simbo's Actions a collection in the section "About Simbo's
  Actions".

## 1.0.1

### Patch Changes

- 1e06401: Replace the note about the monorepo with the section "About Simbo's
  Actions".

  - The README starts with the action itself; the section before "License"
    describes how the action is built, released, and tested, and where issues
    go.
  - Plain Markdown, so it renders the same on the Marketplace and other sites.

## 1.0.0

### Major Changes

- 8c691ca: Create a complete GitHub release: draft, assets, then publish.

  - Works with immutable releases, and never creates tags.
  - Removes leftover drafts, and skips an already published release on request.
  - Generated release notes, a linked discussion, and a job summary.

# gitleaks-scan

## 1.0.13

### Patch Changes

- 1a9387b: Update dependencies.

  - `@simbo/git-repository` to ^2.5.0
  - `@simbo/github-actions-tool-install` to ^1.1.0
  - `@simbo/github-event-commits` to ^1.0.11

## 1.0.12

### Patch Changes

- aa4d249: Update dependencies.

  - `@simbo/git-repository` to ^2.3.0
  - `@simbo/github-actions-report` to ^1.2.0
  - `@simbo/github-actions-utils` to ^2.0.0
  - `@simbo/github-event-commits` to ^1.0.9

## 1.0.11

### Patch Changes

- c691af0: Update dependencies.

  - `@simbo/accessible` ^3.2.0
  - `@simbo/git-repository` ^2.1.3
  - `@simbo/github-actions-report` ^1.1.0
  - `@simbo/github-actions-utils` ^1.3.3
  - `@simbo/github-event-commits` ^1.0.4
  - Indirect `@simbo` dependencies in the lockfile.

## 1.0.10

### Patch Changes

- 5b5c9ed: Resolve the commits of the event with `@simbo/github-event-commits`.

  - Pushes of annotated tags are scanned from the commit the tag points to,
    instead of failing because the head commit is not in the repository.
  - The scanned commits are named as resolved in the repository, such as the
    commit of an annotated tag instead of the tag object.
  - The commits of a new branch or a force push exclude exactly the pushed
    branch of every remote (`--exclude=<remote>/<branch>`); a new tag is
    compared with all remote branches. The options passed to `git log` end with
    `--end-of-options <sha>`.
  - A new branch or a force push in a shallow clone warns that only the commits
    of the clone are scanned, like a scan of the whole history already did.
  - An event file that cannot be read or is not a JSON object fails with the
    messages of `@simbo/github-actions-utils`, and a missing commit names the
    error of `@simbo/git-repository` as its cause.
  - Add `@simbo/github-event-commits` and `@simbo/git-repository`; remove
    `@simbo/git-exec`.

- 5b5c9ed: Read the SARIF report and write the findings with `@simbo/sarif` and
  `@simbo/github-actions-report`.

  - A finding in a file outside of the workspace names its file and line as
    `… (/path/to/file:12)` at the end of the annotation, instead of
    `…, at /path/to/file:12.`
  - An invalid SARIF report fails with the message of `@simbo/sarif`.
  - Add `@simbo/sarif`, `@simbo/github-actions-report`, and `@simbo/plural`;
    remove `escape-html` and `is-path-inside`.

- 5b5c9ed: Install Gitleaks with `@simbo/github-actions-tool-install`.

  - An unsupported runner fails with
    `Unsupported platform linux_x64 (supported: …).` instead of
    `Unsupported runner: linux x64 (…).`
  - Add `@simbo/github-actions-tool-install`; remove `@actions/tool-cache`.

## 1.0.9

### Patch Changes

- 0e7997f: Update dependencies.

  - `@simbo/accessible` ^3.1.0
  - `@simbo/github-actions-utils` ^1.3.2
  - Indirect dependencies in the lockfile.

## 1.0.8

### Patch Changes

- 841d8e9: Update dependencies.

  - `@simbo/github-actions-utils` ^1.2.1
  - Indirect dependencies in the lockfile, among them `undici` 6.29.2 with fixes
    for four security vulnerabilities.

## 1.0.7

### Patch Changes

- 3121477: Annotate findings in files outside of the workspace without a
  location.

  - Such a finding got an annotation with a `../` path that GitHub cannot show.
    Its annotation now has no file and line; the message names the file and line
    instead.
  - The check whether a file is inside the workspace uses `is-path-inside`,
    which is bundled, so a directory such as `..config` still counts as inside.
  - Workspace and working directory are compared with symbolic links resolved,
    so a workspace path with a symbolic link does not put every finding outside.
  - The README describes annotations of findings outside of the workspace.

- 3121477: Check that the `config` and `baseline-path` inputs are readable
  files.

  - The check used to accept any existing path, so a directory only failed later
    inside Gitleaks with a less clear message.
  - It now uses `isReadableFile` from `@simbo/accessible`, which is bundled.
  - The README names directories as invalid input.
  - The error message is now
    `Invalid input "<input>": "<path>" is not a readable file in "<working-directory>".`

  A workflow that passes a directory to one of these inputs now fails early,
  before Gitleaks is installed, with the new message. Workflows with valid files
  are not affected.

## 1.0.6

### Patch Changes

- 0182cd7: Update `@simbo/git-exec` to ^1.1.1.

  - Error messages of failed Git commands show the standard error output on its
    own line, shortened to 500 characters.

## 1.0.5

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

- 6537a69: Run Git with `@simbo/git-exec` ^1.0.3 instead of `@actions/exec`.

  - The Git commands of the scan target detection appear in the debug log.

- 6537a69: Parse inputs with a fixed set of values with `parseOption` from
  `@simbo/github-actions-utils` ^1.1.0.

  - The values are still compared without regard to case, such as `Warn` for
    `warn`.
  - The error for an unknown value ends in `; case-insensitive)`.

- 6537a69: Run the action with `runAction` from `@simbo/github-actions-utils`
  ^1.0.2.

  - A failure reports its message followed by one `Caused by:` line for each
    error in its cause chain.
  - The stack trace of a failure appears in the debug log.

## 1.0.4

### Patch Changes

- 268663f: Require Node.js 24.15.0 or a later 24.x release.

  - `engines.node` in `package.json` is `^24.15.0`.
  - The bundled `@simbo` packages need Node.js 24.15.0 or later; the upper bound
    follows the runtime `node24` the action runs with.
  - GitHub-hosted runners provide it.

- 268663f: Update `@simbo/stringify-error` to ^3.0.0.

## 1.0.3

### Patch Changes

- 4e0746b: Update `@simbo/stringify-error` to ^2.0.1.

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

- 05b45d1: Scan for secrets with Gitleaks 8.30.1 from a pinned and
  checksum-verified binary.

  - By default the commits of a pull request or push; or the whole history, the
    files of the working tree, or commits selected with `log-opts`.
  - A baseline of accepted findings, and reporting without failing.
  - Annotations, a SARIF report, and a job summary; secrets are redacted.

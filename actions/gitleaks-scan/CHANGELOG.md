# gitleaks-scan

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

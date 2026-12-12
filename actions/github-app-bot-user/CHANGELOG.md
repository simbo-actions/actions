# github-app-bot-user

## 1.0.13

### Patch Changes

- c691af0: Update dependencies.

  - `@simbo/github-actions-utils` ^1.3.3
  - Indirect `@simbo` dependencies in the lockfile.

## 1.0.12

### Patch Changes

- cceff35: Write the job summary with `@simbo/github-actions-report`.

  - `code()`, `headerRow()`, and `statusLine()` replace the own markup; the job
    summary stays the same.
  - Remove the dependency `escape-html`.

## 1.0.11

### Patch Changes

- fe05177: Detect a missing bot user with `ignoreNotFound()` of
  `@simbo/github-actions-octokit`.

  - The error for an unknown app slug keeps its message, but no longer names the
    404 response of the API as its cause.

## 1.0.10

### Patch Changes

- 0e7997f: Update dependencies.

  - `@simbo/github-actions-octokit` ^1.2.0
  - `@simbo/github-actions-utils` ^1.3.2
  - Indirect dependencies in the lockfile.

## 1.0.9

### Patch Changes

- c4b3221: Escape HTML in the job summary.

  - The login, the link to the app, and the Git author are escaped, so
    characters like `&` and `"` show as text and cannot break the link.
  - Add `escape-html` ^1.0.3 to the bundled dependencies.

## 1.0.8

### Patch Changes

- 841d8e9: Update dependencies.

  - `@simbo/github-actions-utils` ^1.2.1
  - Indirect dependencies in the lockfile, among them `undici` 6.29.2 with fixes
    for four security vulnerabilities.

## 1.0.7

### Patch Changes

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

- f7dcbdc: Use the description of `action.yml` and the README in `package.json`,
  which is also the description of the repository.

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

- aded0d9: Get the bot user of a GitHub App and its Git identity.

  - User ID, login, name, noreply email, and the author string for Git.
  - A job summary with the bot user.

# apply-repository-settings

## 1.0.14

### Patch Changes

- aa4d249: Update dependencies.

  - `@simbo/github-actions-report` to ^1.2.0
  - `@simbo/github-actions-utils` to ^2.0.0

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

- 0e7997f: Update dependencies.

  - `@simbo/github-actions-octokit` ^1.2.0
  - `@simbo/github-actions-utils` ^1.3.2
  - Indirect dependencies in the lockfile.

## 1.0.10

### Patch Changes

- 841d8e9: Update dependencies.

  - `@simbo/github-actions-utils` ^1.2.1
  - Indirect dependencies in the lockfile, among them `undici` 6.29.2 with fixes
    for four security vulnerabilities.

## 1.0.9

### Patch Changes

- 3d3ddb8: Update `@simbo/github-actions-utils` to ^1.1.3.

  - It parses the input `repository` with `@simbo/github-repository`; the
    accepted `owner/repo` format and the error messages stay the same.

## 1.0.8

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

## 1.0.7

### Patch Changes

- 76db62f: Update dependencies.

  - `@simbo/stringify-error` to ^3.1.0
  - `@octokit/request` to 10.0.19 and `@octokit/graphql` to 9.0.6, indirectly
    through `@actions/github`

## 1.0.6

### Patch Changes

- 268663f: Require Node.js 24.15.0 or a later 24.x release.

  - `engines.node` in `package.json` is `^24.15.0`.
  - The bundled `@simbo` packages need Node.js 24.15.0 or later; the upper bound
    follows the runtime `node24` the action runs with.
  - GitHub-hosted runners provide it.

- 268663f: Update `@simbo/stringify-error` to ^3.0.0.

## 1.0.5

### Patch Changes

- 4e0746b: Update `@simbo/stringify-error` to ^2.0.1.

## 1.0.4

### Patch Changes

- cadcacf: Shorten the description to fit the GitHub Marketplace.

  - The Marketplace allows fewer than 125 characters; the description had 131.
  - "from a YAML file" becomes "from YAML" in `action.yml`, `package.json`, and
    the README.

## 1.0.3

### Patch Changes

- 53a20aa: Send only `enabled` when Actions is turned off.

  - GitHub rejects `allowed_actions` and `sha_pinning_required` with a conflict
    unless Actions is on; with `enabled: false`, the other keys of the group are
    no longer sent or compared.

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

- d645b0b: Apply repository settings from a configuration file, writing only
  what differs.

  - Repository settings, topics, security features, Actions permissions,
    rulesets, labels, environments, autolinks, custom properties, and immutable
    releases.
  - A strict YAML or JSON configuration: unknown keys, wrong types, duplicate
    keys, anchors, and tags fail.
  - `prune` deletes the labels, rulesets, environments, or autolinks that are
    not configured.
  - A dry run, and a job summary of all changes.

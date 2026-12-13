# signed-commit

## 2.0.16

### Patch Changes

- aa4d249: Read the multi-line inputs with `parseList()` of
  `@simbo/github-actions-utils`.

  - `additions`, `deletions`, and `file-pattern` also accept lines that end with
    a carriage return only.

- aa4d249: Update dependencies.

  - `@simbo/git-changes` to ^4.1.14
  - `@simbo/git-repository` to ^2.3.0
  - `@simbo/github-actions-report` to ^1.2.0
  - `@simbo/github-actions-utils` to ^2.0.0
  - `@simbo/github-tags` to ^1.0.8
  - Add `@simbo/github-utils` ^1.1.0 for `isCommitSha()` and the type
    `Repository`, which moved there from `@simbo/github-actions-utils` 2.0.0.

## 2.0.15

### Patch Changes

- c04dc4c: Detect missing paths, symbolic links, and files in the working tree
  with `getPathType()` of `@simbo/accessible`.

  - A path that cannot be read, such as one in a directory without permissions,
    fails with its error, such as `EACCES`, instead of counting as missing,
    which committed the deletion of a tracked file.

## 2.0.14

### Patch Changes

- c691af0: Update dependencies.

  - `@simbo/git-changes` ^4.1.12
  - `@simbo/git-repository` ^2.1.3
  - `@simbo/github-actions-utils` ^1.3.3
  - `@simbo/github-tags` ^1.0.4
  - Indirect `@simbo` dependencies in the lockfile.

## 2.0.13

### Patch Changes

- cceff35: Write the job summary with `@simbo/github-actions-report`.

  - `code()`, `headerRow()`, and `statusLine()` replace the own markup; the job
    summary stays the same.
  - Remove the dependency `escape-html`.

## 2.0.12

### Patch Changes

- edba1cd: Escape the URLs of the links in the job summary.
- edba1cd: Accept a commit SHA in uppercase as `base`.

  - It is lowercased like `expected-head-oid`, instead of being read as a branch
    name.

- edba1cd: Pass the branch and tag names to Git so that they are never read as
  options.

  - `git switch` gets the branch as `--force-create=<branch>`, `git tag` the tag
    after `--end-of-options`.

## 2.0.11

### Patch Changes

- 7e87905: Check branch and tag names with `@simbo/git-refs`.

  - An invalid name says what is wrong with it, such as
    `Invalid input "tags": "v1..0" is not a valid tag name; it contains "..".`;
    so does an invalid `base`.
  - The branch name `HEAD` and the tag name `HEAD` are rejected, as Git does.

- 7e87905: Remove the unused dependency `@simbo/accessible`.
- 7e87905: Find the repository root with `@simbo/git-repository`.

  - Without Git on the runner, the action fails instead of skipping the local
    sync.

## 2.0.10

### Patch Changes

- 09d987a: Create tags with `@simbo/github-tags`.

  - The messages for a tag that cannot be created say "the tag", such as
    `Failed to create the tag "v1.0.0": it already exists on <sha> as a lightweight tag, not as an annotated tag.`
    and
    `Failed to create the tag "v1.0.0": it already exists or is not allowed.`
  - An existing annotated tag is resolved through nested tag objects to its
    commit.

## 2.0.9

### Patch Changes

- 0e7997f: Update dependencies.

  - `@simbo/accessible` ^3.1.0
  - `@simbo/git-changes` ^4.1.11
  - `@simbo/github-actions-octokit` ^1.2.0
  - `@simbo/github-actions-utils` ^1.3.2
  - Indirect dependencies in the lockfile.

## 2.0.8

### Patch Changes

- 841d8e9: Update dependencies.

  - `@simbo/git-changes` ^4.1.8
  - `@simbo/github-actions-utils` ^1.2.1
  - `p-map` ^7.1.2
  - Indirect dependencies in the lockfile, among them `undici` 6.29.2 with fixes
    for four security vulnerabilities.

## 2.0.7

### Patch Changes

- 0e22934: Check with the bundled `is-path-inside` whether a file leads outside
  of the working directory.

  - It replaces a prefix comparison of the resolved paths.
  - A working directory at the file system root no longer rejects every file.

## 2.0.6

### Patch Changes

- 3d3ddb8: Update `@simbo/git-changes` to ^4.1.7.

  - It finds the repository root with `@simbo/git-repository` instead of the
    deprecated `@simbo/find-git-repository-root`; the behavior is unchanged.

- 3d3ddb8: Update `@simbo/github-actions-utils` to ^1.1.3.

  - It parses the input `repository` with `@simbo/github-repository`; the
    accepted `owner/repo` format and the error messages stay the same.

## 2.0.5

### Patch Changes

- 0182cd7: Update `@simbo/git-exec` to ^1.1.1.

  - Error messages of failed Git commands show the standard error output on its
    own line, shortened to 500 characters.

## 2.0.4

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

- 6537a69: Parse inputs with a fixed set of values with `parseOption` from
  `@simbo/github-actions-utils` ^1.1.0.

  - The values are still compared without regard to case, such as `Warn` for
    `warn`.
  - The error for an unknown value ends in `; case-insensitive)`.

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

- 6537a69: Run Git with `@simbo/git-exec` ^1.0.3 instead of an own helper.

  - A failed Git command reports the command, the exit code, and the standard
    error output.

- 6537a69: Read the files to commit in parallel, up to 8 paths at a time.

  - Explicit additions and detected changes are read with `p-map` ^7.1.1 instead
    of one after another; each path starts its own file reads or Git processes,
    so the limit keeps large commits from starting hundreds of them at once.
  - The files stay sorted by path. If several paths are invalid, the error names
    the first one found, which is not always the first in the list.

## 2.0.3

### Patch Changes

- 76db62f: Update `@simbo/git-changes` to ^4.1.4, which runs Git with
  `@simbo/git-exec` instead of `execa`.

  - `detect-changes` finds the repository root with `git rev-parse`, so in a
    linked worktree or a submodule it reads the changes of that worktree or
    submodule instead of an enclosing repository.
  - `execa` and its dependencies are no longer bundled; the bundle shrinks from
    about 697 kB to 577 kB.

- 76db62f: Update dependencies.

  - `@simbo/stringify-error` to ^3.1.0
  - `@octokit/request` to 10.0.19 and `@octokit/graphql` to 9.0.6, indirectly
    through `@actions/github`

## 2.0.2

### Patch Changes

- 268663f: Require Node.js 24.15.0 or a later 24.x release.

  - `engines.node` in `package.json` is `^24.15.0` instead of `>=24.8`.
  - The bundled `@simbo` packages need Node.js 24.15.0 or later; the upper bound
    follows the runtime `node24` the action runs with.
  - The limitations in the README name Node.js 24.15 or later, which
    GitHub-hosted runners provide.

- 268663f: Update dependencies.

  - `@simbo/accessible` to ^3.0.0
  - `@simbo/git-changes` to ^4.0.0
  - `@simbo/stringify-error` to ^3.0.0

## 2.0.1

### Patch Changes

- 4e0746b: Update dependencies.

  - `@simbo/accessible` to ^2.0.1
  - `@simbo/git-changes` to ^3.0.1
  - `@simbo/stringify-error` to ^2.0.1

## 2.0.0

### Major Changes

- 3f31295: Create annotated tags by default.

  - The input `tag-type` selects `annotated` (default) or `lightweight` tags.
  - An annotated tag has the identity of the token as tagger and the message
    `tag-message`, by default the tag name; `{tag}` in `tag-message` is replaced
    with the tag name, for example `Release {tag}`.
  - An existing tag is accepted only if it points to the same commit and has the
    requested type.
  - With `sync`, annotated tags are fetched from `origin` instead of being
    created locally.
  - The rate limit warning counts two requests per annotated tag.
  - The README explains why tags are not signed: GitHub does not sign tag
    objects created via the API.

  Tags are now annotated tag objects instead of lightweight tags. Set
  `tag-type: lightweight` to keep lightweight tags. A re-run of an earlier run
  fails if its lightweight tags exist while annotated tags are requested; set
  `tag-type: lightweight` for it, or delete the tags first.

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

- 8510056: Create signed commits and tags via the GitHub API, shown as verified.

  - Detects changes in the working tree or the index, filtered by file patterns.
  - Refuses to overwrite a branch that moved, and creates missing branches.
  - Creates every tag with its own API call, also without changes.
  - Syncs the local checkout, and reports in a job summary.

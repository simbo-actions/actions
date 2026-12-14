# changesets-status

## 1.0.9

### Patch Changes

- 1a9387b: Update `@simbo/changesets-utils` to ^1.4.0.

## 1.0.8

### Patch Changes

- aa4d249: Update dependencies.

  - `@simbo/changesets-utils` to ^1.2.6
  - `@simbo/github-actions-report` to ^1.2.0
  - `@simbo/github-actions-utils` to ^2.0.0

## 1.0.7

### Patch Changes

- c691af0: Update dependencies.

  - `@simbo/changesets-utils` ^1.2.4
  - `@simbo/github-actions-utils` ^1.3.3
  - Indirect `@simbo` dependencies in the lockfile.

## 1.0.6

### Patch Changes

- cceff35: Write the job summary with `@simbo/github-actions-report`.

  - `code()`, `headerRow()`, and `statusLine()` replace the own markup; the job
    summary stays the same.
  - Remove the dependency `escape-html`.

## 1.0.5

### Patch Changes

- 1916094: Annotate problems with `annotate()` of
  `@simbo/github-actions-report`.

  - A problem in a file outside of the workspace names the file at the end of
    its message, such as `Invalid front matter (/path/to/.changeset/a.md)`,
    instead of leaving the file out.
  - Annotation paths use forward slashes on every platform.
  - Remove the dependency `is-path-inside`.

## 1.0.4

### Patch Changes

- 0e7997f: Update dependencies.

  - `@simbo/changesets-utils` ^1.2.3
  - `@simbo/github-actions-utils` ^1.3.2
  - Indirect dependencies in the lockfile.

## 1.0.3

### Patch Changes

- 841d8e9: Update dependencies.

  - `@simbo/changesets-utils` ^1.2.0: an unknown base ref now fails with a
    message such as `Cannot resolve the Git ref "main" to a commit.`
  - `@simbo/github-actions-utils` ^1.2.1
  - Indirect dependencies in the lockfile, among them `tinyexec` 1.5.1 and
    `undici` 6.29.2 with fixes for four security vulnerabilities.

## 1.0.2

### Patch Changes

- 0e22934: Annotate problems on files in directories whose names start with two
  dots.

  - A file such as `..config/a.md` inside the workspace counted as outside of it
    and got an annotation without a file.
  - The check whether a file is inside the workspace now uses `is-path-inside`.

## 1.0.1

### Patch Changes

- a639c82: Link `changesets-required` in the README, with an example of a pull
  request check that uses both actions.

## 1.0.0

### Major Changes

- 553ee0b: Check whether changesets are present and valid, and what they would
  release, with the rules of Changesets.

  - Needs no installed dependencies and no Changesets CLI; the Changesets
    libraries are bundled.
  - Counts only the changesets added or changed since a ref with `since`, and
    always checks all changesets for problems.
  - Annotates every problem on its file and fails on problems, unless
    `fail-on-problems` is `false`.
  - Outputs the changeset files, the problems, the releases, and the changesets
    that `changeset version` would consume.

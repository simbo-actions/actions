# changesets-required

## 1.0.7

### Patch Changes

- 1a9387b: Update `@simbo/changesets-utils` to ^1.4.0.

## 1.0.6

### Patch Changes

- aa4d249: Update dependencies.

  - `@simbo/changesets-utils` to ^1.2.6
  - `@simbo/github-actions-report` to ^1.2.0
  - `@simbo/github-actions-utils` to ^2.0.0
  - Add `@simbo/github-utils` ^1.1.0 for `readEventValue()` and
    `readEventString()`, which moved there from `@simbo/github-actions-utils`
    2.0.0.

## 1.0.5

### Patch Changes

- c691af0: Update dependencies.

  - `@simbo/changesets-utils` ^1.2.4
  - `@simbo/github-actions-utils` ^1.3.3
  - Indirect `@simbo` dependencies in the lockfile.

## 1.0.4

### Patch Changes

- cceff35: Write the job summary with `@simbo/github-actions-report`.

  - `code()`, `headerRow()`, and `statusLine()` replace the own markup; the job
    summary stays the same.
  - Remove the dependency `escape-html`.

## 1.0.3

### Patch Changes

- 1916094: Read the event payload with `readEventPayload()` of
  `@simbo/github-actions-utils`.

  - An event file that cannot be read fails with
    `Cannot read the event payload from "<path>".`
  - An event file that is not a JSON object fails with
    `Invalid event payload in "<path>" (expected a JSON object).`, also for
    invalid JSON, which failed with a parse error before; a JSON value other
    than an object no longer counts as an event without pull request.

## 1.0.2

### Patch Changes

- 0e7997f: Update dependencies.

  - `@simbo/changesets-utils` ^1.2.3
  - `@simbo/github-actions-utils` ^1.3.2
  - Indirect dependencies in the lockfile.

## 1.0.1

### Patch Changes

- 841d8e9: Update dependencies.

  - `@simbo/changesets-utils` ^1.2.0: an unknown base ref now fails with a
    message such as `Cannot resolve the Git ref "main" to a commit.`
  - `@simbo/github-actions-utils` ^1.2.1
  - Indirect dependencies in the lockfile, among them `tinyexec` 1.5.1 and
    `undici` 6.29.2 with fixes for four security vulnerabilities.

## 1.0.0

### Major Changes

- a639c82: Check whether a change needs a changeset and has one, with the rules
  of Changesets.

  - Needs no installed dependencies and no Changesets CLI; the Changesets
    libraries are bundled.
  - Requires a changeset for changed packages, as `changeset status` decides
    with `changedFilePatterns`, `ignore`, and `privatePackages`, or for every
    change with `require: always`.
  - Counts only changesets added or changed since the base, and only those that
    release a package, unless `allow-empty` is set.
  - Exempts pull requests by author and actor, by default `dependabot[bot]`, and
    by label.
  - Fails with one message that names the changed packages and their files,
    unless `fail-on-unsatisfied` is `false`.

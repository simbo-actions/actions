# changesets-status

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

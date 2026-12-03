# changesets-required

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

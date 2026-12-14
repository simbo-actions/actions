# changesets-policy

## 1.0.0

### Major Changes

- 711686d: Check changesets in pull requests, merge groups, and pushes against
  one configurable policy, instead of several actions and script steps.

  - Fails on invalid changesets, `.changeset/config.json`, or
    `.changeset/pre.json`, also those already on the base.
  - Requires a changeset like `changesets-required`, with `require`
    (`changed-packages`, `always`, `never`), `exempt-authors`, `exempt-labels`,
    and `allow-empty`; only added changesets count, changed ones of the base
    only with `allow-changed`.
  - Finds changesets that a release consumed already, for example brought back
    by a stacked branch, by their deletion with the same content in the history
    of the base, or in `.changeset/pre.json`; `consumed-match: path` matches by
    path alone, and `forbid-consumed` turns this off.
  - Lets pull requests to `released-branches`, by default the default branch,
    merge only on top of a base without unreleased changesets, unless they
    release them, as a version pull request does, also in pre mode; removing
    them without a version change fails. An explicit `base` that names a branch
    sets the base branch.
  - Without a base, as on a push, checks validity and consumed changesets and
    outputs the pending changesets for the release decision.
  - Reports every violation as annotation and in the job summary, and outputs
    them as JSON; `fail-on-violations: false` only warns.

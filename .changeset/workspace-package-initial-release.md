---
'workspace-package': major
---

Find one package of a workspace by name or folder, check its version, and output
its metadata.

- Finds the workspaces of a monorepo, optionally with its root package, or the
  single package of a repository, as `version-bumps` does; only `name` is
  required in a `package.json`.
- Selects by `name`, `slug`, and `dir` (folder name or path), which can be
  combined and must all match; without a selector, the only package.
- Checks the version against `expect-version`, for example the version of a
  release tag from `parse-release-tag`.
- Outputs the name, folder, path, version, private flag, manifest, changelog,
  and the whole `package.json`; `changelog` is set even if the file is missing,
  so that `changelog-section` fails instead of reading another changelog.
- Fails on no, an ambiguous, or another version, with the packages in the
  message; the job summary shows the package or the error.

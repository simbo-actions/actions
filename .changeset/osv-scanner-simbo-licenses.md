---
'changelog': patch
---

Override the license of the own `@simbo` packages in `osv-scanner.toml` as MIT.

- osv-scanner takes licenses from deps.dev, which lists new versions only hours
  to days after their release and reports them as `UNKNOWN` until then.
- The overrides are permanent and name every package, since osv-scanner does not
  match names by pattern.

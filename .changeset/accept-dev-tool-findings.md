---
'changelog': patch
---

Accept new osv-scanner findings in development tools that are not bundled and
have no usable fix.

- `tar` 7 via `license-checker-rseidelsohn`: the license check does not extract
  archives; the fixes are only in tar 8.
- `glob` 13 (unlimited brace expansion in `ignore` patterns) and `minimatch` 10
  (`escape()` output): only patterns of this repository are matched; the fixes
  are only in the next majors.
- Remove the accepted glob finding that the updated `glob` no longer reports.
- The new entries expire on 2027-03-02.

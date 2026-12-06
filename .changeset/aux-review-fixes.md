---
'@tupik/infra': patch
'@tupik/lint': patch
'@tupik/mcp': patch
'@tupik/testing': patch
'@tupik/env': patch
'@tupik/password': patch
---

Fixes from the review of the auxiliary packages:

- `@tupik/infra`: the redactor cleans what a value's `toJSON` returns (keys, IPs, depth and cycles), so an object cannot bypass redaction with its own `toJSON`. A `Date` in a log field or a trace attribute is now kept as its ISO string.
- `@tupik/lint`: `tupik/no-unscoped-lookup` treats a handler as checked only when a comparison sets the record's owner or tenant against the principal. A comparison of the principal alone (a role check) no longer silences the rule. `--output` is resolved against the working directory.
- `@tupik/mcp`: wildcard routes (`/files/*path`) become tools that take the rest of the path as `params.path`; `.` and `..` segments are refused. Two routes that would become the same tool name now fail when the server is created instead of one silently replacing the other.
- `@tupik/testing`: the fuzzer reports classified fields that leak in error responses. `expectContract` sends placeholders for the captures of a route pattern (`test-id`) instead of the literal pattern. `inject` sends a `null` body as JSON `null`.
- `@tupik/env`: `string({ pattern })` works with `g` and `y` regular expressions on every value. `url({ protocols })` matches protocol names in any case.
- `@tupik/password`: a failed `initPassword` keeps the module that loaded before, instead of forcing a reload of the bundled file.

---
'@tupik/mcp': patch
---

A tool call now joins its path to the request origin instead of resolving it as a relative URL. A root wildcard value such as `/evil.example/admin/drop` used to become a protocol-relative URL whose path reached a route that was never opted in; it now stays inside the tool's own route.

Path params must be non-empty: an empty `:param` collapsed the path into `//` and could reach another route, and now answers `-32602`.

The JSON-RPC request body is capped by the new `maxBodyBytes` option (default 1 MiB, the same as `@tupik/core` route bodies). A larger declared or streamed body answers 413 without being read in full.

A `body` argument on a method that cannot carry one (`GET`, `DELETE`...) answers `-32602` instead of an internal error.

A reply whose status the route contract does not declare is redacted with the `pii`, `health` and `secret` fields of every declared status, so an unexpected status no longer hands classified fields to the model.

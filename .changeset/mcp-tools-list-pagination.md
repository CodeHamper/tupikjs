---
'@tupik/mcp': minor
---

Add the `toolsPageSize` option to `createMcpServer`: `tools/list` returns at most that many tools per page and an
opaque `nextCursor` while tools remain, which the client sends back as `params.cursor`; a cursor the server did not hand
out is an `invalidParams` (`-32602`) error. Both request styles (with `initialize` and version 2026-07-28) page the same
way. A non-positive or non-integer value throws `RangeError`. Without the option every tool is returned in one result,
as before.

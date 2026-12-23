---
'@tupik/mcp': minor
---

`createMcpServer` speaks the MCP version `2026-07-28`, which has no handshake, and still serves older clients on the same
endpoint. Each request chooses, and nothing needs to be configured.

- New method `server/discover`. Results of this version carry `resultType`, the server info in `_meta` and, on lists, a
  caching hint. The new `cache` option changes the hint (default 5 minutes, `private`).
- The `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` headers are compared with the body, and so are the
  `Mcp-Param-*` headers of arguments with `x-mcp-header` in their JSON Schema. A difference gets 400 with `-32020`.
- `traceparent` and `tracestate` in `_meta` reach the route as headers.
- `initialize` also accepts `2025-11-25`. New export `MCP_STATELESS_VERSIONS`; `JsonRpcError` has an optional `data`.

For older clients one answer changed: an unknown `MCP-Protocol-Version` header still gets 400, now with the code `-32022`,
the request id and the supported version, instead of `-32600`.

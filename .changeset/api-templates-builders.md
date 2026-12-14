---
"create-tupik": patch
---

The API examples (`--example minimal`, `webhooks`, `realtime` and `mcp-server`) declare their schemas with
`@tupik/schema/builders`. A generated app depends on `@tupik/schema`; `minimal`, `webhooks` and `mcp-server` no longer
depend on `zod`.

- `realtime` keeps `zod` for the message text and the body that holds it: `trim()` changes the value, and the
  builders never transform.
- `mcp-server` marks the fields themselves: `s.string().pii()` for the e-mail and `classify(s.string(), 'health')`
  for the diagnosis. The audit and the MCP tools see the same classes as before.
- One input is now refused: an empty `Last-Event-ID` header on `GET /events` of `realtime` answers 400 (it used to
  count as `0`).

The READMEs of `@tupik/core`, `@tupik/schema`, `@tupik/openapi` and `@tupik/testing` show their schema examples with
the builders. Any Standard Schema v1 (Zod, Valibot and others) still works everywhere.

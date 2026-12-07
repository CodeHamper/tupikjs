# MCP server from the route contract

`@tupik/mcp` turns routes tagged `mcp` into tools for an AI model (MCP over Streamable HTTP). A tool call is a
request to `app.fetch` with the caller's `authorization` header, so the route's `access`, validation and response
shaping all apply.

![MCP tools list and a call that drops pii and health fields](./docs/terminal.svg)

- `GET /patients` and `GET /patients/:id` are tagged `mcp`; `GET /patients/:id/chart` is not, so the model never
  sees it.
- The `Patient` schema classifies `email` as `pii` and `diagnosis` as `health`. The REST API serves them to the
  doctor who owns the record; the MCP result drops them and lists what it removed in `_meta['tupik/removed']`.
  Release a class only on purpose: `createMcpServer(app, { allowDataClasses: ['pii'] })`.
- No principal answers `UNAUTHORIZED`; another doctor's patient answers `NOT_FOUND` (`access: { owner }`).

```bash
pnpm start          # REST on http://127.0.0.1:3000, MCP on POST /mcp
pnpm check
```

Classes live on the field schemas, so the list route's `z.array(Patient)` drops the same fields without a
`classify` of its own (the same holds for `.extend`, `.pick`, `.partial`, nesting and unions).

## Audit

`0 errors, 3 warnings`. The warnings, `sensitive-data`, are the inventory of routes that handle `pii`/`health`;
they are authenticated and owner checked. Record purpose and legal basis with `tupik data-map --config`.

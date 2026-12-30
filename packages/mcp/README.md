# @tupik/mcp

Turns a **Tupik** app into an MCP server (Streamable HTTP, JSON-RPC 2.0, stateless). The routes you opt in become
tools whose input schema comes from the route contract. A tool call is a request to `app.fetch`, so the same access
rules, principal, validation and response shaping apply; classified `pii`/`health` fields are removed before the
result reaches the model unless you release them.

Documentation: [tupik.org/docs/mcp](https://tupik.org/docs/mcp/)

## Install

```bash
npm install @tupik/mcp @tupik/core
```

## Usage

```ts
import { createApp, createModule } from '@tupik/core';
import { createMcpServer } from '@tupik/mcp';

const patients = createModule('/patients').get('/:id', {
  access: { owner: (ctx) => findPatient(ctx.params.id)?.doctorId },
  tags: ['mcp'], // opt-in: only tagged routes become tools
  schema: { response: { 200: Patient } }, // Patient classifies email as pii, diagnosis as health
  handler: (ctx) => findPatient(ctx.params.id),
});
const app = createApp({ authenticate: bearerUser }).register(patients);

const mcp = createMcpServer(app, { name: 'clinic', version: '1.0.0' });
// Workers: export default { fetch: (request) => new URL(request.url).pathname === '/mcp' ? mcp.fetch(request) : app.fetch(request) };
```

`tools/call { name: 'getPatientsById', arguments: { params: { id: 'p1' } } }` runs `GET /patients/p1` with the
`authorization` and `cookie` headers of the MCP request. No principal gets `UNAUTHORIZED`, someone else's patient
gets `NOT_FOUND`, and the doctor gets the record without `email` and `diagnosis` (listed in `_meta['tupik/removed']`).

## Options

| Option | Default | Purpose |
| --- | --- | --- |
| `tools` | `{ tag: 'mcp' }` | Routes tagged with `tag`, or a list of `'METHOD /path'` (unknown entries throw) |
| `allowDataClasses` | `[]` | Classes the model may receive (`'pii'`, `'health'`); `secret` is always removed |
| `forwardHeaders` | `['authorization', 'cookie']` | Headers copied to the app call |
| `allowedOrigins` | `[]` | `Origin` values accepted (DNS rebinding guard); requests without `Origin` pass |
| `maxBodyBytes` | `1048576` (1 MiB) | Largest JSON-RPC request body; bigger ones get 413 |
| `name`, `version`, `instructions` | `tupik`, `0.0.0` | Sent on `initialize` and `server/discover` |
| `cache` | `{ ttlMs: 300000, scope: 'private' }` | How long a client may keep `tools/list` (version `2026-07-28`); `public` lets a shared proxy serve the list to anyone |
| `toolsPageSize` | none (one page) | Most tools per `tools/list` page (positive integer). A longer list returns an opaque `nextCursor` to send back as `params.cursor`; an unknown cursor is `-32602` |
| `schemaConverter` | none | Standard Schema to JSON Schema for the tool input schemas |

A call always targets its own route: path params must be non-empty and free of `.`/`..` segments, a `body`
argument is refused on methods without a body (`-32602`), and a reply status the contract does not declare is
redacted with the classified fields of every declared status.

## Protocol versions

One endpoint serves both kinds of client, and each request chooses. There is nothing to configure.

| Client | Methods |
| --- | --- |
| `2026-07-28` (no handshake: version and capabilities in `params._meta` of every request) | `server/discover`, `tools/list`, `tools/call` |
| `2025-11-25`, `2025-06-18`, `2025-03-26` | `initialize`, `ping`, `tools/list`, `tools/call` |

With `2026-07-28`:

- The `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` headers must agree with the body, or the request gets 400 with
  `-32020`. An unknown version gets 400 with `-32022` and the supported list, an unknown method 404 with `-32601`.
- An argument whose JSON Schema has `'x-mcp-header': 'Region'` is repeated by the client in `Mcp-Param-Region`, so a
  gateway can route on it, and the server refuses a header that differs from the body. An annotation that is not valid, or on
  a field classified with `classify`, throws at startup.
- `traceparent` and `tracestate` in `_meta` become headers of the app call, so the span of the route joins the trace of
  the agent. `baggage` is not forwarded.
- Wrong arguments come back as a tool result with `isError: true`, which the model can read and correct.

Notifications get 202; batches, GET streams, sessions, `subscriptions/listen`, tasks and `input_required` results are not
offered. No SDK dependency: it runs wherever `fetch` does.

## License

MIT

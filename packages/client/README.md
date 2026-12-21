# @tupik/client

Type-safe RPC client for **Tupik**. `createTypedClient<typeof app>()` infers paths, params, inputs and
response `data` from the app's routes, with no code generation. Includes an SSE stream parser and a
WebSocket helper.

Documentation: [tupik.org/docs/client](https://tupik.org/docs/client/)

## Install

```bash
npm install @tupik/client @tupik/core
```

## Usage

```ts
import { createApp, createModule } from '@tupik/core';
import { createTypedClient, streamSse } from '@tupik/client';

const app = createApp().register(
  createModule('/users').get('/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params.id, name: 'Ada' }) }),
);

// In production pass `baseUrl` of the server; here the client calls the app in-process.
const client = createTypedClient<typeof app>({
  baseUrl: 'http://localhost',
  fetch: (input, init) => app.fetch(new Request(input, init)),
});

const result = await client.get('/users/:id', { params: { id: '7' } });
if (result.ok) console.log(result.data.name); // 'Ada' (typed)
else if (result.kind === 'problem') console.log(result.error.code); // RFC 9457 problem from the API
else console.log(result.kind); // 'http', 'network', 'timeout' or 'abort'

// Server-Sent Events: parse any `text/event-stream` body.
const { body } = new Response('retry: 5000\n\nevent: tick\ndata: 1\n\n');
const onControl = (control: { id?: string; retry?: number }) => console.log(control); // { retry: 5000 }
if (body) for await (const event of streamSse(body, { onControl })) console.log(event); // { event: 'tick', data: '1' }
```

A frame with `retry:` or `id:` and no `data` dispatches no event, but the WHATWG spec still applies it: `streamSse`
hands it to `onControl`, and `connectSse` uses it for the reconnect delay and the next `Last-Event-ID`. A server that
sends `retry: 3000` on connect no longer needs `reconnect.delayMs` to match.

`id` and `retry` persist, as in the WHATWG spec: every event after an `id:` or `retry:` line carries the last ones seen.
`streamSse` accepts CRLF, LF and a lone CR as line endings, and a CRLF split across two chunks counts as one break.

`params` fills the `:name` and `*name` placeholders (a bare `*` takes the key `*`). A plain param is one encoded
segment. A wildcard keeps its slashes and encodes each segment; a `.` or `..` segment throws a `TypeError`. A param with
no value (missing, `undefined`, `null` or `''`, plain or wildcard) throws before any request is sent, with an error like
`Missing route param: id (GET /users/:id): it is undefined. Pass a value for id in the params option.`, so no literal
`:id` ever goes out. A `GET` or `HEAD` call takes no `body`, typed or at runtime.

Reconnect delays (`baseDelayMs`, `maxDelayMs`, `delayMs`, `maxAttempts`) must be numbers of 0 or more: NaN or a negative
value throws a `RangeError` when the connection starts. Delays are at least 100 ms and at most the `setTimeout` maximum
(`Infinity` is clamped). A listener that throws does not stop a reconnect: the error goes to
`reportError`, or to `console.error` where it does not exist.

WebSocket reconnects back off: each attempt doubles the delay from `baseDelayMs` up to `maxDelayMs`. The count starts over
only after a connection has stayed open for 5 s. A server that accepts and closes at once therefore sees growing intervals,
and `maxAttempts` counts those attempts too.

## Key API

| Export | Purpose |
| --- | --- |
| `createTypedClient<typeof app>({ baseUrl, headers?, fetch? })` | Typed `get`/`post`/`put`/`patch`/`delete`/`head`/`options`; results are `{ ok: true, data, response }` or `{ ok: false, kind, error, response }` with `kind` `'problem'`, `'http'`, `'network'`, `'timeout'` or `'abort'` |
| `createClient(options)` / `TupikClient` | Untyped client (`request(method, path, options)`) |
| `RouteErrorCode<Route>` / `AccessProblemCode` | On a typed call, a `kind: 'problem'` result types `error.code` as the route's declared `errors` codes plus `UNAUTHORIZED`/`FORBIDDEN`/`NOT_FOUND` |
| `streamSse(body, { onControl? })` | Async iterator of `{ event, data, id?, retry? }`; `onControl` gets `{ id?, retry? }` of a frame without `data` |
| `connectSse(url, { reconnect?, lastEventId?, signal?, fetch?, headers? })` | SSE over `fetch` with optional reconnect: `Last-Event-ID` and the server `retry:` (with or without data) |
| `createWebSocket(url, options?)` | WebSocket with an injectable constructor |
| `createRpcProxy(client, prefix?, method?)` | Dynamic property-path proxy |

## License

MIT

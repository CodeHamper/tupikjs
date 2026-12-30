# @tupik/client

Type-safe RPC client for **Tupik**. `createTypedClient<typeof app>()` infers paths, params, inputs and
response `data` from the app's routes, with no code generation. Includes an SSE stream parser and a
WebSocket helper.

Documentation: [tupik.org/docs/client](https://tupik.org/docs/client/)

## Install

```bash
npm install @tupik/client @tupik/core
```

The client imports only types from `@tupik/core`: nothing of the server reaches the browser bundle when the app is
imported with `import type`.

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
if (body) for await (const event of streamSse(body, { onControl })) console.log(event); // { event: 'tick', data: '1', retry: 5000 }
```

`data` is typed from the `200` or `201` response schema of the route, or else from what the handler returns. A handler that
returns a `Response` (`ctx.json(...)` included) without a response schema gives `unknown`.

## Failures, timeouts and retries

HTTP errors, network failures, timeouts and aborts never reject: they come back as `{ ok: false, kind }`. `signal`,
`timeout`, `credentials` and `retry` are set on the client, or on one call, which overrides them (the signals combine):

```ts
const client = createTypedClient<typeof app>({
  baseUrl: 'https://api.example.com',
  timeout: 5_000, // ms for the whole call, retries included
  retry: { attempts: 2 }, // off unless set
});

const result = await client.get('/users/:id', { params: { id: '7' }, signal: AbortSignal.timeout(1_000) });
```

`retry` applies to `GET`, `HEAD`, `PUT`, `DELETE` and `OPTIONS` only, after a network failure or a status in `statuses`
(default 408, 425, 429, 500, 502, 503, 504). The delay starts at `baseDelayMs` (100), doubles up to `maxDelayMs` (5000)
and follows `Retry-After`; a `Retry-After` above `maxDelayMs` ends the retries.

`onRetry` observes the retries: it is called once before each wait, never after the final attempt, with a `RetryInfo`
(`attempt` counts retries from 1, `delayMs` is the wait, `status` is set when a response came back and `error` when
none did). An error it throws, or a rejected promise it returns, is ignored, so logging or metrics never change the
request.

```ts
const client = createClient({
  baseUrl: 'https://api.example.com',
  retry: { attempts: 3, onRetry: ({ attempt, delayMs, status }) => console.warn('retry', attempt, 'in', delayMs, 'ms', status) },
});
```

On a typed call `error.code` is one of the codes the route declares, of `access`, or of the engine. A request refused by a
schema is a `problem` with status 400 and the code `VALIDATION_ERROR`:

```ts
if (!result.ok && result.kind === 'problem' && result.error.code === 'VALIDATION_ERROR') {
  console.log(result.error['errors']); // [{ pointer: '/body/name', message: 'Required' }]
}
```

The other engine codes (`INVALID_BODY`, `PAYLOAD_TOO_LARGE`...) are problems when the app sets `errorFormat: 'problem'`;
without it they arrive as `kind: 'http'`. The codes of middleware and of an `HttpError` you throw are not in the type:
compare them through a `string` (`const code: string | undefined = result.error.code`).

## Server-Sent Events

A frame with `retry:` or `id:` and no `data` dispatches no event, but the WHATWG spec still applies it: `streamSse`
hands it to `onControl`, and `connectSse` uses it for the reconnect delay and the next `Last-Event-ID`. A server that
sends `retry: 3000` on connect no longer needs `reconnect.delayMs` to match.

`id` and `retry` persist, as in the WHATWG spec: every event after an `id:` or `retry:` line carries the last ones seen.
`streamSse` accepts CRLF, LF and a lone CR as line endings, and a CRLF split across two chunks counts as one break. A line or an event above 1 MiB throws an
`SseOverflowError`.

Without `reconnect`, `connectSse` ends when the server closes the stream. A failed status or a response that is not
`text/event-stream` throws and is never retried.

## Params

`params` fills the `:name` and `*name` placeholders (a bare `*` takes the key `*`). A plain param is one encoded
segment. A wildcard keeps its slashes and encodes each segment; a `.` or `..` segment rejects with a `TypeError`. A param with
no value (missing, `undefined`, `null` or `''`, plain or wildcard) rejects the call before any request is sent, with an error like
`Missing route param: id (GET /users/:id): it is undefined. Pass a value for id in the params option.`, so no literal
`:id` ever goes out. A `GET` or `HEAD` call takes no `body`, typed or at runtime.

## Reconnecting

The `reconnect` options (`baseDelayMs`, `maxDelayMs`, `maxAttempts` of the WebSocket, `delayMs` and `maxAttempts` of SSE) must be numbers of 0 or more: NaN or a negative
value throws a `RangeError` when the connection starts. Delays are at least 100 ms and at most the `setTimeout` maximum
(`Infinity` is clamped). A listener that throws does not stop a reconnect: the error goes to
`reportError`, or to `console.error` where it does not exist.

WebSocket reconnects back off: each attempt doubles the delay from `baseDelayMs` up to `maxDelayMs`. The count starts over
only after a connection has stayed open for 5 s. A server that accepts and closes at once therefore sees growing intervals,
and `maxAttempts` counts those attempts too.

## Key API

| Export | Purpose |
| --- | --- |
| `createTypedClient<typeof app>({ baseUrl, headers?, fetch?, signal?, timeout?, credentials?, retry? })` | Typed `get`/`post`/`put`/`patch`/`delete`/`head`/`options`; results are `{ ok: true, data, response }` or `{ ok: false, kind, error, response }` with `kind` `'problem'`, `'http'`, `'network'`, `'timeout'` or `'abort'` |
| `createClient(options)` / `TupikClient` | Untyped client (`request(method, path, options)`) |
| `RouteErrorCode<Route>` / `AccessProblemCode` / `EngineProblemCode` | On a typed call, a `kind: 'problem'` result types `error.code` as the route's declared `errors` codes, plus `UNAUTHORIZED`/`FORBIDDEN`/`NOT_FOUND`, plus the codes of the engine (`VALIDATION_ERROR`...) |
| `streamSse(body, { onControl? })` | Async iterator of `{ event, data, id?, retry? }`; `onControl` gets `{ id?, retry? }` of a frame without `data` |
| `connectSse(url, { reconnect?, lastEventId?, signal?, fetch?, headers?, credentials? })` | SSE over `fetch` with optional reconnect: `Last-Event-ID` and the server `retry:` (with or without data) |
| `createWebSocket(url, options?)` | WebSocket with an injectable constructor (`WebSocket`), `protocols` and `reconnect` (off by default) |
| `createRpcProxy(client, prefix?, method?)` | Dynamic property-path proxy: `rpc.users.list(options)` calls `POST /users/list`; `withMethod('GET')` switches the verb of a branch |

## License

MIT

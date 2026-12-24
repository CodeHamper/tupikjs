# @tupik/node

Node.js HTTP driver for **Tupik**. It serves any `app.fetch` over `node:http`, streams request and response
bodies, enforces a body limit (413), takes a fast path that skips building a native `Request`
for body-less requests and upgrades WebSocket connections natively (RFC 6455, no dependency).

Documentation: [tupik.org/docs/node](https://tupik.org/docs/node/)

## Install

```bash
npm install @tupik/node @tupik/core
```

Node.js 22.12 or later.

## Usage

```ts
import { once } from 'node:events';
import { createApp, createModule } from '@tupik/core';
import { serve } from '@tupik/node';

const app = createApp().register(
  createModule().get('/health', { access: 'public', handler: (ctx) => ctx.json({ ok: true }) }),
);

const server = serve(app, { port: 3000 }); // hostname defaults to 127.0.0.1
await once(server, 'listening');

const response = await fetch('http://127.0.0.1:3000/health');
console.log(response.status, await response.json()); // 200 { ok: true }
server.close();
```

## WebSocket

The upgrade request goes through the app like any request (hooks, middleware, `access`, validation). The route
handler accepts it with `upgradeWebSocket`; an anonymous client gets its 401 before the handshake.

`ctx.principal` is typed by the principal you declare once with `TupikRegister` (see `@tupik/core`).

```ts
import { createApp, createModule } from '@tupik/core';
import { serve, upgradeWebSocket } from '@tupik/node';

declare module '@tupik/core' {
  interface TupikRegister {
    principal: { id: string };
  }
}

const live = createModule('', { access: 'authenticated' }).get('/ws', {
  handler: (ctx) =>
    upgradeWebSocket(
      ctx,
      {
        open: (ws) => ws.send('hello ' + ctx.principal.id),
        message: (ws, data) => {
          ws.send(typeof data === 'string' ? data.toUpperCase() : data);
        },
        close: (ws, code, reason) => console.log('closed', code, reason),
      },
      { maxPayload: 64 * 1024, origin: ['https://app.example.com'] },
    ),
});

serve(createApp({ authenticate: findUser }).register(live), { port: 3000 });
```

- Text, binary, fragmented messages, ping/pong and the closing handshake; client frames must be masked.
- `maxPayload` (default 1 MiB) is checked on each frame header and across fragments, before buffering: bigger
  messages close with 1009. Invalid UTF-8 closes with 1007, protocol errors with 1002, a throwing handler with 1011.
  Fragments are joined into one growing buffer, so a flood of tiny continuation frames costs no memory per frame.
- `idleTimeout` (default 120 s, 0 disables) closes a silent connection with 1001; `closeTimeout` (default 5 s)
  drops a peer that never answers the close frame.
- `origin` (list or predicate) answers 403 to other origins; `protocols` negotiates `Sec-WebSocket-Protocol`.
- A plain HTTP request to the route (or any runtime other than `@tupik/node`) gets 426 Upgrade Required.
- `server.close()` sends 1001 to open sockets; `server.closeAllConnections()` drops them.
- No `permessage-deflate`. If you attach your own `'upgrade'` listener (for example the `ws` library), the driver
  steps aside; `serve(app, { webSocket: false })` turns the feature off. With your own server, call
  `dispatchUpgrade(app, req, socket, head)` from its `'upgrade'` event.

## Key API

| Export | Purpose |
| --- | --- |
| `serve(app, { port?, hostname?, bodyLimit?, onError?, webSocket?, gracefulShutdown?, shutdownTimeout?, return503OnClosing?, connectionTimeout?, maxRequestsPerSocket? })` | Starts a `node:http` server once the app's `onStartup` hooks are done; returns the `Server` |
| `serve(app, { workers: n \| 'auto', reusePort?, shutdownTimeout? })` | `node:cluster` workers (SO_REUSEPORT on Linux, Node ≥ 22.12); the primary gets a `ServeCluster` (`ready`, `workers`, `close()`). A crashed worker is respawned after 100 ms, doubling up to 5 s; after 10 deaths in a row without a listening worker, the primary stops respawning |
| `dispatch(app, req, res, options?)` | Handle one request inside your own server |
| `upgradeWebSocket(ctx, handlers, options?)` | Accept a WebSocket from a route handler (`open`, `message`, `close`, `error`) |
| `dispatchUpgrade(app, req, socket, head, options?)` | Run an `'upgrade'` event of your own server through the app |
| `toWebRequest(req, options?)` / `sendResponse(res, response)` | Lower-level conversions |
| `PayloadTooLargeError` | An `HttpError` (413, `PAYLOAD_TOO_LARGE`) thrown when the body exceeds `bodyLimit` (default 1 MiB). A Tupik app answers it without logging it or calling `onError` |

`bodyLimit` covers every body and comes before the limits of the app: a route with a higher `bodyLimit` of its own needs
`serve(app, { bodyLimit })` at least as high. The other JSON routes keep the limit of `createApp`.

`bodyLimit` and `maxPayload` must be numbers `>= 0` (`Infinity` turns the limit off on purpose). `NaN` (for example
`Number(process.env.LIMIT)` when the variable is unset), a negative value or a string throws a `RangeError`: `serve`
throws at startup, `toWebRequest` rejects, `upgradeWebSocket` throws (the route answers 500), instead of reading
without any limit.

Errors the driver answers itself (413, the 400 for an unsafe `Host`, 500) use the app's error format: `{ code, message }`,
or RFC 9457 `application/problem+json` when the app is created with `errorFormat: 'problem'`.

When the client leaves in the middle of an upload, the read of the body fails with an `HttpError` (499,
`CLIENT_DISCONNECTED`). It is not a failure of the handler: a Tupik app does not log it nor call `onError`, and the status
an access log or a trace sees is 499 instead of 500. An error the handler throws on its own is still logged.

## Lifecycle hooks

`serve` runs the hooks of a Tupik app: `onStartup` before it listens, `onShutdown` after the drain on a signal.

```ts
const app = createApp()
  .onStartup(() => pool.connect())
  .onShutdown(() => pool.end());

const server = serve(app, { port: 3000 }); // listens after pool.connect()
```

- Without `onStartup` hooks the server listens at once. If you already call `await app.start()` yourself, the hooks
  run once.
- A startup hook that fails keeps the server from listening and is emitted as its `'error'` event, like a port in use:
  with no listener for it, the process ends with an error.
- Every `onShutdown` hook runs, in reverse order, even when one fails; failures are logged. They get up to
  `shutdownTimeout` of their own, after the drain.
- With `workers`, each worker runs the hooks; there the primary bounds the drain and the hooks together.
- `server.close()` from your own code, or `gracefulShutdown: false`, does not run `onShutdown`: call `await app.stop()`.

## Graceful shutdown

On `SIGTERM` or `SIGINT`, `serve` stops accepting connections, lets the requests in flight finish and closes each
keep-alive socket as soon as it is idle (a plain `server.close()` waits for `keepAliveTimeout` on the sockets that
were busy). Open WebSockets get a 1001 close.

- `shutdownTimeout` (ms, default 10 000) bounds the wait; what is still running after it is dropped. It must be a
  number `>= 0` (`Infinity` waits without a limit); `NaN` or a negative value throws a `RangeError` at startup.
- When the servers of the process are drained and the `onShutdown` hooks ran, the process ends with the same signal, as it would without a listener,
  even if timers or connection pools are still open. If your code has its own listener for the signal, it decides when
  to exit and nothing is sent.
- A second signal while draining ends the process at once.
- The listeners (one per signal, shared by every server of the process) are removed when the server closes.
- `return503OnClosing: true` sheds load while the server closes: see below.
- `gracefulShutdown: false` registers nothing. With `workers`, the primary process handles the signals and the option
  does not apply.

### Requests that arrive while the server closes

Closing the server closes the idle keep-alive sockets, but a request can still arrive on a connection that was just
opened, or behind a slow request on the same socket. By default it runs like any other, and the answer says
`Connection: keep-alive` although the socket is about to be closed: a client that reuses it can get a connection reset.

```ts
serve(app, { port: 3000, return503OnClosing: true });
```

With the option on, from the moment the server closes (a signal, or your own `server.close()`):

- a new request, a WebSocket upgrade included, gets 503 in the error format of the app (code `HTTP_ERROR`, as
  `new HttpError('Service Unavailable', { status: 503 })` would). The app does not run, so the client or the load balancer can
  safely send it to another instance;
- the requests in flight finish, and every answer that has not started yet carries `Connection: close`. A request
  already waiting behind one of them on the same socket gets no answer: the client sees `Connection: close` and sends it
  again. Behind a stream that had started, it gets the 503;
- a `Connection` header set by the handler itself wins and is sent as it is. On a signal the socket still closes as soon as
  it is idle; after a plain `server.close()`, `keepAliveTimeout` closes it.

The 503 is sent without reading the body of the request. A client in the middle of a large upload can see a connection
reset instead of the 503, and one that sent `Expect: 100-continue` still gets `100 Continue` first.

It needs a server created by `serve`; `dispatch` does not know your server. In a cluster each worker applies it once the
primary disconnects it.

## Socket limits

| Option | `node:http` property | Default |
| --- | --- | --- |
| `headersTimeout` | `server.headersTimeout`: time to receive the headers | Node's (60 s) |
| `requestTimeout` | `server.requestTimeout`: time to receive the whole request | Node's (300 s) |
| `keepAliveTimeout` | `server.keepAliveTimeout`: idle time between two requests | Node's (5 s) |
| `connectionTimeout` | `server.timeout`: time without any traffic, a request in flight included, but not between two requests | `0` (off) |
| `maxRequestsPerSocket` | `server.maxRequestsPerSocket`: requests served on one socket | `0` (no limit) |

- `connectionTimeout` destroys the socket without an answer, so keep it above your slowest handler and the longest silence
  of a stream (send SSE comments more often than that). An open WebSocket follows its own `idleTimeout` instead. It does
  not replace `headersTimeout` and `requestTimeout`, which stop a client that sends one byte at a time.
- Between two requests of a keep-alive socket `keepAliveTimeout` applies instead of `connectionTimeout`, even when it is
  longer: with `connectionTimeout: 1_000` and `keepAliveTimeout: 5_000`, an idle socket stays open for about 5 s after an
  answer. Only with `keepAliveTimeout: 0` does `connectionTimeout` close it.
- `maxRequestsPerSocket` answers the last request with `Connection: close`; Node answers a later one on that socket with an
  empty 503. It moves long-lived clients to new instances behind a load balancer.
- Both must be integers `>= 0`; anything else throws a `RangeError` at startup.
- These options, like `return503OnClosing`, exist only in this driver. `@tupik/uws`, `@tupik/bun` and `@tupik/edge` do not
  have them: there the runtime or the platform owns the sockets.

## License

MIT

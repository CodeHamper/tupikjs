# @tupik/uws

[uWebSockets.js](https://github.com/uNetworking/uWebSockets.js) adapter for **Tupik**: serves an app on the
uWS HTTP server instead of `node:http`. Same app, same behavior (routing, hooks, `access`, validation, 404/405,
the 400 for an unsafe `Host`), more requests per second.

Documentation: [tupik.org/docs/api](https://tupik.org/docs/api/)

## Install

uWebSockets.js is not on the npm registry: it installs from its GitHub release tag, and this package takes it as a
peer dependency.

```bash
npm install @tupik/uws @tupik/core uNetworking/uWebSockets.js#v20.72.0
```

## Usage

```ts
import { createApp, createModule } from '@tupik/core';
import { serveUws } from '@tupik/uws';

const app = createApp().register(
  createModule().get('/', { access: 'public', handler: () => ({ server: 'uws' }) }),
);

const server = serveUws(app, { port: 3000 });
console.log('listening on', server.port);
// later: server.close();
```

## Measured

`@tupik/uws`, `@tupik/node` and `@tupik/core` 1.12.0 (commit `6596822`), 2026-12-22, Node.js 24.21.0, linux x64, Intel
Core i7-6700 with 8 threads. Same app (one JSON GET, and one JSON POST echo with a validated body), one server
process, autocannon with 64 connections for 8 s, mean of 6 interleaved rounds on the same machine:

| Route | `@tupik/node` | `@tupik/uws` |
| --- | --- | --- |
| `GET /json` | 28.3k req/s, p99 4 ms | 53.3k req/s, p99 2 ms |
| `POST /echo` | 15.9k req/s, p99 7 ms | 22.2k req/s, p99 6 ms |

Run it in the repository with `pnpm build && pnpm bench:drivers`: it prints the versions and the commit it measured.
The gain depends on the route: the more your handler does, the less the HTTP server weighs.

## What it does

- Tupik apps get the same lightweight request as on `@tupik/node` (no native `Request`, headers copied only when
  read, abort signal created only when read), and a synchronous `app.handle` result is written without an `await`.
- Request bodies stream into the app with backpressure (the socket pauses while the app is not reading) and stop
  at `bodyLimit` (default 1 MiB) with a 413. A `content-length` above the limit is refused before the app runs.
- Responses whose body is known leave in one write with an exact `content-length`; streams (SSE, large files) are
  written chunk by chunk, waiting for `onWritable` when uWS is full, and cancelled when the client leaves.
- `ctx.req.signal` aborts when the client disconnects. In the middle of an upload, the read of the body also fails with an
  `HttpError` (499, `CLIENT_DISCONNECTED`), which is not logged as a failure of the handler.
- Errors outside the app answer a generic 500; `onError` receives the error, and the default logs its name only.
- Errors the driver answers itself (413, the 400 for an unsafe `Host`, 500) use the app's error format, like
  `@tupik/node`: `{ code, message }`, or `application/problem+json` with `createApp({ errorFormat: 'problem' })`.
- What gets logged is the same as on `@tupik/node`: a refused request (400, 401, 404, 413...) writes nothing, and the failure
  of a handler is logged once, by the app or by its `onError` hook.

## Options

| Option | Default | Purpose |
| --- | --- | --- |
| `port` | `0` | Port; read the one picked by the OS from `server.port` |
| `hostname` | `'127.0.0.1'` | Bind address |
| `bodyLimit` | 1 MiB | Larger request bodies get 413. It covers every body, so a route with a higher `bodyLimit` of its own needs this one at least as high |
| `onError` | logs the error name | Unexpected failures (the client gets a generic 500) |
| `app` | `uWS.App()` | An existing `App()` or `SSLApp()`, to add native uWS routes next to the Tupik app |
| `webSocket` | `true` | `upgradeWebSocket` through the app on `ws('/*')`; `{ maxPayloadLength }` sets the uWS ceiling (16 MiB); `false` turns it off |

## Lifecycle hooks

`serveUws` returns the server synchronously and does not listen for signals: call `await app.start()` (`onStartup`)
before it, and `await app.stop()` (`onShutdown`) after `server.close()`.

## Several cores

uWS runs on one thread. On Linux it listens with `SO_REUSEPORT`, so start one process per core (for example with
`node:cluster`) and call `serveUws` with the same port in each.

## WebSockets

`upgradeWebSocket` from `@tupik/node` works here with the same contract: `serveUws` registers `ws('/*')` next to
`any('/*')`, the upgrade request runs the whole pipeline (hooks, middleware, `access`, validation) before the 101,
and only a route that returned `upgradeWebSocket(ctx, handlers, options)` gets a socket. An anonymous client on an
`authenticated` route gets its 401 as plain HTTP; any other answer (403, 404, 426...) too, and the connection closes.

```ts
import { createApp, createModule } from '@tupik/core';
import { upgradeWebSocket } from '@tupik/node';
import { serveUws } from '@tupik/uws';

const chat = createModule('', { access: 'authenticated' }).get('/ws', {
  handler: (ctx) =>
    upgradeWebSocket(ctx, {
      message: (ws, data) => {
        ws.send(typeof data === 'string' ? 'echo: ' + data : data);
      },
    }, { origin: ['https://app.example'] }),
});

// `verify` is your own token check: it returns the principal or null.
const app = createApp({ authenticate: (ctx) => verify(ctx.req.headers.get('authorization')) }).register(chat);
serveUws(app, { port: 3000 });
```

Handlers get the same `ServerWebSocket` (`send`, `ping`, `close`, `readyState`, `bufferedAmount`, `protocol`);
`origin` (403), `protocols`, `maxPayload` (default 1 MiB, close 1009), a throwing handler (1011) and `idleTimeout`
(default 120 s, close 1001, one timer per socket) behave as on `@tupik/node`, and `server.close()` closes open
sockets with 1001. Differences that come from uWS:

- `maxPayloadLength` (option `webSocket: { maxPayloadLength }`, default 16 MiB) is one ceiling for the whole
  `ws('/*')` route. Each socket's `maxPayload` is checked below it once uWS has the full message; a message above
  the ceiling makes uWS drop the connection (the client sees 1006, `close` gets 1006).
- `closeTimeout` is not used: uWS sends the close frame, calls `close` right away with the server's code and ends
  the TCP connection itself.
- Response headers the gates set (cookies, request id) ride on the 101, as on Node. Extensions
  (permessage-deflate) are not negotiated, as on Node.
- `webSocket: false` skips the `ws('/*')` route, to register your own uWS `ws` routes on `app`.

## Differences from `@tupik/node`

- `connectionTimeout`, `maxRequestsPerSocket`, `keepAliveTimeout` and the other socket options of `@tupik/node` are options of
  `node:http`: uWS has its own timeouts and `serveUws` does not expose them.
- There is no `return503OnClosing`. `close()` always ends the responses in flight with `Connection: close`.

## Key API

| Export | Purpose |
| --- | --- |
| `serveUws(app, options?)` | Registers the app on `any('/*')` and `ws('/*')`, listens and returns `{ app, port, close() }`. `close()` stops listening, sends 1001 to the WebSockets, drops idle keep-alive connections and ends in-flight responses with `Connection: close` (dropping the sockets once they are out) |
| `createUwsHandler(app, options?)` | The `(res, req) => void` handler, to mount on your own uWS routes |

## License

MIT. uWebSockets.js is Apache-2.0.

# @tupik/uws

[uWebSockets.js](https://github.com/uNetworking/uWebSockets.js) adapter for **Tupik**: serves an app on the
uWS HTTP server instead of `node:http`. Same app, same behavior (routing, hooks, `access`, validation, 404/405,
the 400 for an unsafe `Host`), more requests per second.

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

Same app (one JSON GET and one JSON POST echo route), Node 24, autocannon with 64 connections for 8 s, two
rounds on the same machine (2026-12-02):

| Route | `@tupik/node` | `@tupik/uws` |
| --- | --- | --- |
| `GET /json` | ~28.4k req/s, p99 4 to 5 ms | ~39.5k req/s, p99 3 ms |
| `POST /echo` | ~12.6k req/s | ~17k req/s |

## What it does

- Tupik apps get the same lightweight request as on `@tupik/node` (no native `Request`, headers copied only when
  read, abort signal created only when read), and a synchronous `app.handle` result is written without an `await`.
- Request bodies stream into the app with backpressure (the socket pauses while the app is not reading) and stop
  at `bodyLimit` (default 1 MiB) with a 413.
- Responses whose body is known leave in one write with an exact `content-length`; streams (SSE, large files) are
  written chunk by chunk, waiting for `onWritable` when uWS is full, and cancelled when the client leaves.
- `ctx.req.signal` aborts when the client disconnects.
- Errors outside the app answer a generic 500; `onError` receives the error, and the default logs its name only.

## Options

| Option | Default | Purpose |
| --- | --- | --- |
| `port` | `0` | Port; read the one picked by the OS from `server.port` |
| `hostname` | `'127.0.0.1'` | Bind address |
| `bodyLimit` | 1 MiB | Larger request bodies get 413 |
| `onError` | logs the error name | Unexpected failures (the client gets a generic 500) |
| `app` | `uWS.App()` | An existing `App()` or `SSLApp()`, to add native uWS WebSocket routes next to the Tupik app |

## Several cores

uWS runs on one thread. On Linux it listens with `SO_REUSEPORT`, so start one process per core (for example with
`node:cluster`) and call `serveUws` with the same port in each.

## Not supported yet

`upgradeWebSocket` from `@tupik/node` does not work here. For WebSockets, register uWS's own `ws` routes on the
`app` you pass in, or use `@tupik/node`.

## Key API

| Export | Purpose |
| --- | --- |
| `serveUws(app, options?)` | Registers the app on `any('/*')`, listens and returns `{ app, port, close() }` |
| `createUwsHandler(app, options?)` | The `(res, req) => void` handler, to mount on your own uWS routes |

## License

MIT. uWebSockets.js is Apache-2.0.

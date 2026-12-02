# @tupik/node

Node.js HTTP driver for **Tupik**. It serves any `app.fetch` over `node:http`, streams request and response
bodies, enforces a body limit (413) and takes a fast path that skips building a native `Request`
for body-less requests.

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

## Key API

| Export | Purpose |
| --- | --- |
| `serve(app, { port?, hostname?, bodyLimit?, onError? })` | Starts a `node:http` server; returns the `Server` |
| `serve(app, { workers: n \| 'auto', reusePort?, shutdownTimeout? })` | `node:cluster` workers (SO_REUSEPORT on Linux, Node ≥ 22.12); the primary gets a `ServeCluster` (`ready`, `workers`, `close()`) |
| `dispatch(app, req, res, options?)` | Handle one request inside your own server |
| `toWebRequest(req, options?)` / `sendResponse(res, response)` | Lower-level conversions |
| `PayloadTooLargeError` | Thrown when the body exceeds `bodyLimit` (default 1 MiB) |

## License

MIT

# @tupik/edge

Edge adapter for **Tupik**: exposes an app as a fetch handler for Cloudflare Workers. Worker `env` and `ctx`
are forwarded to `ctx.runtime`. Fastly and other fetch-based runtimes are not verified yet (planned).

## Install

```bash
npm install @tupik/edge @tupik/core
```

## Usage

```ts
import { createApp, createModule } from '@tupik/core';
import { createEdgeWorker, getEnv } from '@tupik/edge';

const app = createApp().register(
  createModule().get('/', { access: 'public', handler: (ctx) => ({ greeting: getEnv<{ GREETING?: string }>(ctx).GREETING ?? 'hello' }) }),
);

// Cloudflare Workers: `export default worker;`
const worker = createEdgeWorker(app);

const response = await worker.fetch(new Request('https://example.com/'), { GREETING: 'hi from the edge' });
console.log(await response.json()); // { greeting: 'hi from the edge' }
```

## Key API

| Export | Purpose |
| --- | --- |
| `createEdgeWorker(app)` | `{ fetch(request, env, ctx) }` module-worker object |
| `toEdgeHandler(app)` | Bare `(request, env?, ctx?) => Promise<Response>` handler |
| `getEnv<TEnv>(ctx)` | Typed access to the runtime bindings inside a handler |

## License

MIT

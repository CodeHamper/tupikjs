# @tupik/bun

Bun adapter for **Tupik**: serves an app with `Bun.serve`.

Documentation: [tupik.org/docs/edge-bun](https://tupik.org/docs/edge-bun/)

## Install

```bash
bun add @tupik/bun @tupik/core
```

## Usage

Run with `bun run server.ts`:

```ts
import { createApp, createModule } from '@tupik/core';
import { serveBun } from '@tupik/bun';

const app = createApp().register(
  createModule().get('/', { access: 'public', handler: () => ({ runtime: 'bun' }) }),
);

const server = serveBun(app, { port: 3000 });
const response = await fetch('http://localhost:3000/');
console.log(await response.json()); // { runtime: 'bun' }
server.stop();
```

## Lifecycle hooks

`serveBun` returns the server synchronously and does not listen for signals, so the app's hooks are yours to call:

```ts
await app.start(); // onStartup
const server = serveBun(app, { port: 3000 });
process.once('SIGTERM', async () => {
  await server.stop();
  await app.stop(); // onShutdown
  process.exit(0);
});
```

## Key API

| Export | Purpose |
| --- | --- |
| `serveBun(app, options?)` | Starts `Bun.serve` with the app's paths as native `routes` and `fetch` as fallback; every other `Bun.serve` option (`tls`, `idleTimeout`...) is forwarded. Returns the server (`port`, `stop()`) |
| `createBunRoutes(app, handler)` / `toBunPath(path)` | The `routes` object `serveBun` builds |
| `createBunHandler(app)` | Bare fetch handler for `Bun.serve({ fetch })` |

## License

MIT

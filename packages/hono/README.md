# @tupik/hono

Mount a **Tupik** app inside a [Hono](https://hono.dev) app and move an API to Tupik one route at a time.
The Hono request (`c.req.raw`), bindings (`c.env`) and execution context (`c.executionCtx`, for `waitUntil`)
reach the Tupik app as `ctx.req` and `ctx.runtime`; its `Response` (headers and streams included) goes back to Hono as is.

Documentation: [tupik.org/docs/hono](https://tupik.org/docs/hono/)

## Install

```bash
npm install @tupik/hono @tupik/core hono
```

`hono` (`^4.10.0` or `^5.0.0`) is a peer dependency: the adapter uses the one your app already has.

## Usage

```ts
import { Hono } from 'hono';
import { createApp, createModule } from '@tupik/core';
import { toHono, tupikHandler } from '@tupik/hono';

const v2 = createApp().register(
  createModule().access('public').get('/users/:id', { handler: (ctx) => ({ id: ctx.params.id }) }),
);

const hono = new Hono();
hono.route('/v2', toHono(v2)); // GET /v2/users/7: Tupik sees /users/7

// Same thing with a pattern: pass the prefix to remove.
hono.all('/v3/*', tupikHandler(v2, { basePath: '/v3' }));

export default hono; // Cloudflare Workers, Bun or @hono/node-server
```

### Falling back to Hono

With `fallthrough: true`, paths the Tupik app has no route for go to the next Hono handler, so the old Hono route
keeps answering until its Tupik version exists:

```ts
hono.route('/api', toHono(tupikApp, { fallthrough: true })); // Tupik first
hono.get('/api/reports', legacyReports); // still Hono
```

Only unmatched paths fall through. A 404 from a Tupik handler or from `access.owner` is returned as is.
A path that exists in Tupik with another method falls through too, so a Hono route for that method works whether it is
declared before or after the mount. The app is not changed: its `notFound` stays yours.

### Reusing the Hono user

`honoAuthenticate` turns what a Hono middleware already resolved into the Tupik principal, so `access` works without a
second login:

```ts
import type { Context } from 'hono';
import { honoAuthenticate } from '@tupik/hono';

type AppEnv = { Variables: { user: User | undefined } };

const v2 = createApp({ authenticate: honoAuthenticate((c: Context<AppEnv>) => c.get('user')) });
```

A request that did not come through `toHono`/`tupikHandler` is anonymous.

## Key API

| Export | Purpose |
| --- | --- |
| `toHono(app, { fallthrough? })` | Hono sub-app for `hono.route(prefix, ...)`; the prefix is removed |
| `tupikHandler(app, { basePath?, fallthrough? })` | Hono handler for `hono.all(pattern, ...)` or `hono.use(...)` |
| `honoAuthenticate(read)` | `authenticate` for `createApp` that reads the principal from the Hono context |

## Notes

- A Hono middleware that already read the body (`c.req.json()`, a validator) leaves `c.req.raw` consumed. Validate in
  Tupik instead; that is the point of migrating the route.
- Hono middleware declared before the mount (CORS, logger, auth) runs for Tupik routes too; headers it sets after
  `await next()` land on the Tupik response.

## License

MIT

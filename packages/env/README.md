# @tupik/env

Environment validated at startup for **Tupik**: typed variables, secrets that never reach logs and Cloudflare bindings
checked by shape. If something is missing or wrong, the app does not start. Zero dependencies, no `node:*` imports.

Documentation: [tupik.org/docs/env](https://tupik.org/docs/env/)

## Install

```bash
npm install @tupik/env
```

## Node, Bun

Validate before `serve`: a bad environment throws one `EnvError` listing every problem (names only, never values). Messages of schemas from other libraries are not shown, because they may quote the value they rejected: the issue names the variable and the schema's vendor instead.

```ts
import { defineEnv, number, oneOf, secret, url } from '@tupik/env';
import { serve } from '@tupik/node';

const env = defineEnv({
  JWT_SECRET: secret({ minLength: 32 }),
  PUBLIC_URL: url(),
  MODE: oneOf(['development', 'production']),
  PORT: number({ integer: true, default: 3000 }),
}).parse(); // process.env or Bun.env

serve(app, { port: env.PORT });
```

## Cloudflare Workers

```ts
import type { ExecutionContextLike } from '@tupik/core';
import { binding, defineEnv, secret, withEnv } from '@tupik/env';
import { app } from './app.js'; // your createApp(...)

const env = defineEnv({ JWT_SECRET: secret({ minLength: 32 }), DB: binding.d1(), CACHE: binding.kv() });

// Type `ctx` (ExecutionContextLike, or ExecutionContext from @cloudflare/workers-types): left out, withEnv infers
// `unknown`, which app.fetch does not accept in strict mode.
export default { fetch: withEnv(env, (request, vars, ctx: ExecutionContextLike) => app.fetch(request, vars, ctx)) };
```

`withEnv` validates once per isolate on the first request. An invalid env logs the problems once and answers a generic
`500 application/problem+json`: the app never runs half-configured.

## Public values for the browser

`publicEnv` picks, by name, the variables the browser may know: the body of a `/config.json` route, or the props of
an island. The values are read when it runs, so one build serves every environment with its own values instead of
freezing them at build time.

```ts
import { defineEnv, oneOf, publicEnv, secret, url } from '@tupik/env';

const definition = defineEnv({ API_URL: url(), STAGE: oneOf(['staging', 'production']), SESSION_SECRET: secret({ minLength: 32 }) });
const env = definition.parse();

publicEnv(definition, env, ['API_URL', 'STAGE']); // { API_URL: 'https://api.example.com', STAGE: 'production' }
publicEnv(definition, env, ['SESSION_SECRET']); // throws: declared with secret(), so it cannot be public
```

Only the names listed are copied. A name `defineEnv` does not declare, a `secret()`, a binding and a value that is
not a string, a number or a boolean throw a `TypeError` that names the variable and never its value; an optional
variable without a value is left out. A variable declared with a schema of your own carries no kind, so nothing
marks it as a secret: declare secrets with `secret()`.

## Key API

| Export | Purpose |
| --- | --- |
| `defineEnv(shape)` | `.parse(source?)` (throws `EnvError`), `.safeParse(source?)`, `.shape`; `InferEnv<typeof env>` |
| `string`, `secret`, `url`, `number`, `boolean`, `oneOf` | Builders with `optional` / `default` (`secret` has no default); any synchronous Standard Schema also works |
| `binding.d1/kv/r2/queue/durableObject/rateLimit/service()` | Duck-typed bindings; `binding.d1<D1Database>()` for the real type |
| `withEnv(definition, handler, { log? })` | Workers `fetch` guarded by the env |
| `publicEnv(definition, env, keys)` | The listed variables as a plain object for the browser; refuses secrets, bindings and undeclared names; `PublicEnv` |

`JSON.stringify(env)` and `console.log(env)` show secrets as `'[redacted]'` and bindings as `'[binding]'`. A secret read
directly (`env.JWT_SECRET`) is a plain string: do not log it.

## License

MIT

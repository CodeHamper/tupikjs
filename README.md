# Tupik

[![npm](https://img.shields.io/npm/v/@tupik/core?label=%40tupik%2Fcore)](https://www.npmjs.com/package/@tupik/core)
[![npm org](https://img.shields.io/badge/npm-%40tupik-cb3837)](https://www.npmjs.com/org/tupik)
[![license](https://img.shields.io/npm/l/@tupik/core)](LICENSE)
[![docs](https://img.shields.io/badge/docs-tupik.org-165a84)](https://tupik.org/)

**Website and documentation: [tupik.org](https://tupik.org/)** · [docs](https://tupik.org/docs/) · [Tupik UI](https://tupik.org/ui/)

Tupik is a TypeScript web framework that is secure by construction: every route declares who may call it, validates its input and classifies the sensitive data it handles, so an API does not leak data by omission, even when the code is written by an AI assistant.

Tupik is on [npm](https://www.npmjs.com/org/tupik) ([`@tupik/core`](https://www.npmjs.com/package/@tupik/core), [`create-tupik`](https://www.npmjs.com/package/create-tupik) and the other `@tupik/*` packages). The public API follows semver: see the [changelog](CHANGELOG.md).

## Install

Start a new project:

```bash
npm create tupik@latest my-api
```

Or add Tupik to an existing one (pick the driver for your runtime: `@tupik/node`, `@tupik/bun` or `@tupik/edge`):

```bash
npm install @tupik/core @tupik/node
# or
pnpm add @tupik/core @tupik/node
```

## Why Tupik

Tupik is for teams that want the rules people forget (authorization, validation, personal data, rate limits)
to fail the build or the startup instead of depending on review.

- **No route without an access rule.** `access` is required by the types and checked again at startup.
  Public routes are declared as `access: 'public'`, never by omission.
- **Owner checks built in.** `access: { owner }` answers 404 to anyone who does not own the record (BOLA,
  the first item of the OWASP API Top 10).
- **Data classes.** Fields marked `pii`, `health` or `secret` are tracked by the audit and the data map,
  masked in traces, and `secret` fields never leave the API. Undeclared response fields are cut.
- **Typed error catalog.** Errors are declared once and raised with `ctx.fail`; clients get the union of codes.
- **Proof in CI.** `tupik audit`, `tupik fuzz`, `tupik-lint` and generated access tests check what types cannot.
- **Ready for coding agents.** An [Agent Skill](skills/tupik/SKILL.md), `llms.txt` and an `AGENTS.md` in every
  new project teach assistants the rules.

## Example

```ts compile
import { createApp, createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';

interface User {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const notes = new Map<string, { id: string; ownerId: string; title: string }>();

const notesModule = createModule('/notes')
  .get('/', {
    access: 'authenticated',
    handler: (ctx) => [...notes.values()].filter((note) => note.ownerId === ctx.principal.id),
  })
  .get('/:id', {
    // Only the owner gets the note; everyone else gets 404.
    access: { owner: (ctx) => notes.get(ctx.params.id)?.ownerId },
    schema: { params: s.object({ id: s.string({ max: 64 }) }) },
    handler: (ctx) => notes.get(ctx.params.id),
  });

const health = createModule().get('/health', { access: 'public', handler: () => ({ ok: true }) });

export const app = createApp({
  // Resolve the signed-in user from a session or a verified token; null means anonymous.
  authenticate: (ctx): User | null => (ctx.req.headers.get('authorization') === 'Bearer demo' ? { id: 'u1' } : null),
}).register(health, notesModule);
```

`app.fetch(request)` is the whole interface: serve it with `@tupik/node`, `@tupik/bun` or `@tupik/edge`, or
mount it inside Hono with `@tupik/hono`. Remove the `access` line from a route and the file stops compiling.

## Packages

| Package | Role |
| --- | --- |
| [`@tupik/core`](packages/core) | Router, modules, access rules, data classes, error catalog (zero dependencies) |
| [`@tupik/schema`](packages/schema) | Standard Schema validation and precompiled validators |
| [`@tupik/middleware`](packages/middleware) | Sessions, CSRF, tenants, rate limits, webhooks, idempotency and more |
| [`@tupik/node`](packages/node), [`@tupik/bun`](packages/bun), [`@tupik/edge`](packages/edge), [`@tupik/uws`](packages/uws) | Runtime drivers (`@tupik/uws`: the uWebSockets.js server, about 35% more requests per second than `node:http`) |
| [`@tupik/hono`](packages/hono) | Mount a Tupik app inside Hono, one route at a time |
| [`@tupik/client`](packages/client) | Typed client inferred from the app, SSE and WebSocket |
| [`@tupik/openapi`](packages/openapi) | OpenAPI 3.1, `tupik audit`, data map, contract checks |
| [`@tupik/testing`](packages/testing) | In-process tests, generated access tests, `tupik fuzz` |
| [`@tupik/lint`](packages/lint) | `tupik-lint`: BOLA, raw rows, logged request data, hard-coded secrets |
| [`@tupik/env`](packages/env) | Environment and Cloudflare bindings validated at startup |
| [`@tupik/password`](packages/password) | Argon2id in WebAssembly for Workers, Node and Bun |
| [`@tupik/infra`](packages/infra) | Redacting logger, storage, OpenTelemetry tracing |
| [`@tupik/mcp`](packages/mcp) | MCP server from the app, with the same access rules |
| [`create-tupik`](packages/create-tupik) | Project scaffold with `AGENTS.md`, `llms.txt` and the skill |

Runtimes: Node.js 22.12 or later, Bun and Cloudflare Workers are tested. Other fetch-based runtimes may work
through `@tupik/edge` but are not supported yet.

## Learn more

- Documentation: [tupik.org/docs](https://tupik.org/docs/)
- Examples you can run: [`examples/`](examples)
- For AI assistants: [`skills/tupik/SKILL.md`](skills/tupik/SKILL.md), [`llms.txt`](https://tupik.org/llms.txt)
- [Changelog](CHANGELOG.md), [security policy](SECURITY.md), [contributing guide](CONTRIBUTING.md)

## License

[MIT](LICENSE)

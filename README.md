# Tupik

[![npm](https://img.shields.io/npm/v/@tupik/core?label=%40tupik%2Fcore)](https://www.npmjs.com/package/@tupik/core)
[![npm org](https://img.shields.io/badge/npm-%40tupik-cb3837)](https://www.npmjs.com/org/tupik)
[![license](https://img.shields.io/npm/l/@tupik/core)](LICENSE)
[![docs](https://img.shields.io/badge/docs-tupik.org-165a84)](https://tupik.org/)

**Website and documentation: [tupik.org](https://tupik.org/)** · [docs](https://tupik.org/docs/) · [Tupik UI](https://tupik.org/ui/)

Tupik is a TypeScript web framework that is secure by construction: every route declares who may call it, validates its input and classifies the sensitive data it handles, so an API does not leak data by omission, even when the code is written by an AI assistant.

Tupik is on [npm](https://www.npmjs.com/org/tupik) ([`@tupik/core`](https://www.npmjs.com/package/@tupik/core), [`create-tupik`](https://www.npmjs.com/package/create-tupik) and the other `@tupik/*` packages). The core packages are stable (`1.x`, semver); `@tupik/pages`, the `@tupik/ui` packages, `@tupik/ui-native` and `@tupik/ui-react` are in `0.x`, where a minor release may change the API. See the [changelog](CHANGELOG.md) for the current versions and the [support policy](https://tupik.org/docs/support/) for the rules.

## Install

Tupik is ESM only and needs Node.js 22.12 or later, Bun or Cloudflare Workers. Start a new project:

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
- **Data classes.** Fields marked `pii`, `health` or `secret` are tracked by the audit and the data map and masked in
  traces. Undeclared fields and `secret` fields are cut from what a handler returns or passes to `ctx.json`; a
  hand-built `Response`, `ctx.text` and streams are sent as is ([limits](SECURITY.md#what-each-guarantee-assumes-and-does-not-cover)).
- **Typed error catalog.** Errors are declared once and raised with `ctx.fail`; clients get the union of codes.
- **Checks in CI.** `tupik scan` (route audit, lint and data checks in one command), `tupik fuzz` and generated access tests
  check what types cannot.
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
| [`@tupik/postgres`](packages/postgres) | Idempotency keys, sessions and rate limits in PostgreSQL, and operations that run once in your transaction; you bring the driver (`0.x`) |
| [`@tupik/redis`](packages/redis) | Rate limits, sessions, webhook deliveries and idempotency keys in Redis, shared by every instance; you bring the client (`0.x`) |
| [`@tupik/node`](packages/node), [`@tupik/bun`](packages/bun), [`@tupik/edge`](packages/edge), [`@tupik/uws`](packages/uws) | Runtime drivers (`@tupik/uws`: the uWebSockets.js server, about 40% more requests per second than `@tupik/node` on a validated JSON POST in 1.12.0) |
| [`@tupik/hono`](packages/hono) | Mount a Tupik app inside Hono, one route at a time |
| [`@tupik/client`](packages/client) | Typed client inferred from the app, SSE and WebSocket |
| [`@tupik/openapi`](packages/openapi) | OpenAPI 3.1 and 3.2, `tupik audit`, `tupik scan`, data map, contract checks |
| [`@tupik/testing`](packages/testing) | In-process tests, generated access tests, `tupik fuzz` |
| [`@tupik/lint`](packages/lint) | `tupik-lint`: BOLA, raw rows, logged request data, hard-coded secrets |
| [`@tupik/env`](packages/env) | Environment and Cloudflare bindings validated at startup |
| [`@tupik/password`](packages/password) | Argon2id in WebAssembly for Workers, Node and Bun |
| [`@tupik/infra`](packages/infra) | Redacting logger, storage, OpenTelemetry tracing |
| [`@tupik/mcp`](packages/mcp) | MCP server from the app, with the same access rules |
| [`@tupik/pages`](packages/pages) | Preact SSR and islands on Tupik routes; loaders cut to their declared props, secret fields never reach the HTML (`0.x`) |
| [`@tupik/ui`](packages/ui), [`@tupik/ui-motion`](packages/ui-motion), [`@tupik/ui-charts`](packages/ui-charts), [`@tupik/ui-icons`](packages/ui-icons), [`@tupik/ui-blocks`](packages/ui-blocks) | Zero-dependency CSS components with design tokens, light and dark themes; motion, charts, icons and blocks as add-ons (`0.x`) |
| [`@tupik/ui-native`](packages/ui-native) | The same tokens and themes for React Native and Expo, with accessible components and no runtime dependencies (`0.x`) |
| [`@tupik/ui-react`](packages/ui-react) | Tupik UI in React and Next.js: modals, toasts, tabs, menus, combobox, date and masked fields, form errors and a typed data table over the same CSS; runs on Preact too (`0.x`) |
| [`@tupik/mobile`](packages/mobile) | Session in secure storage, reconnecting SSE and WebSocket, deep links as an allow-list and an update hook for React Native apps (`0.x`) |
| [`@tupik/mobile-updates`](packages/mobile-updates) | Over-the-air update server you run yourself: signed manifests, gradual rollout, rollback, adoption, and a CLI that publishes from your own CI (`0.x`) |
| [`create-tupik`](packages/create-tupik) | Project scaffold with `AGENTS.md`, `llms.txt` and the skill |

## Pages and UI

[`@tupik/pages`](packages/pages) builds server-rendered pages on the same routes as the API: each page is a `GET` route
with a required `access`, and its loader output is cut to the page's declared props. [`@tupik/ui`](packages/ui) is the
stylesheet and component set the pages use; `@tupik/ui-motion`, `@tupik/ui-charts`, `@tupik/ui-icons` and
`@tupik/ui-blocks` add motion, charts, icons and blocks, each loaded only when a page uses it. For React and Next.js there is
[`@tupik/ui-react`](packages/ui-react), over the same CSS and scripts. For React Native and Expo
there is [`@tupik/ui-native`](packages/ui-native), with the same tokens and themes, and [`@tupik/mobile`](packages/mobile), with the session, streams and links of the app.
`--template mobile` creates an Expo app with both.

Start a site (themes: `landing`, `blog`, `docs`, `dashboard`):

```bash
npm create tupik@latest my-site -- --template pages --theme docs
# or, where the extra `--` is optional
pnpm create tupik@latest my-site --template pages --theme docs
```

The [templates](templates/README.md) show each theme and link to its demo when it has one; run the others locally with
`npm install` and `npm run dev`.

- Pages: [`packages/pages`](packages/pages), docs at [tupik.org/docs/pages](https://tupik.org/docs/pages/)
- UI: [`packages/ui`](packages/ui), docs at [tupik.org/ui](https://tupik.org/ui/)
- UI for React Native: [`packages/ui-native`](packages/ui-native), docs at [tupik.org/docs/ui-native](https://tupik.org/docs/ui-native/)
- UI for React and Next.js: [`packages/ui-react`](packages/ui-react), docs at [tupik.org/docs/ui-react](https://tupik.org/docs/ui-react/)
- Mobile apps: [`packages/mobile`](packages/mobile), docs at [tupik.org/docs/mobile](https://tupik.org/docs/mobile/)
- Over-the-air updates: [`packages/mobile-updates`](packages/mobile-updates), docs at [tupik.org/docs/mobile-updates](https://tupik.org/docs/mobile-updates/)

## Runtimes

Node.js 22.12 or later, Bun and Cloudflare Workers are supported and tested in CI. Deno and Fastly Compute are compatible
through [`@tupik/edge`](packages/edge), checked by hand and not in CI. Other fetch-based runtimes may work, but no release
checks them. The [support page](https://tupik.org/docs/support/) has the level of each one.

## Learn more

- Documentation: [tupik.org/docs](https://tupik.org/docs/)
- Examples you can run: [`examples/`](examples)
- Templates you can create or deploy: [`templates/`](templates/README.md)
- For AI assistants: [`skills/tupik/SKILL.md`](skills/tupik/SKILL.md), [`llms.txt`](https://tupik.org/llms.txt)
- [Changelog](CHANGELOG.md), [security policy](SECURITY.md), [contributing guide](CONTRIBUTING.md)
- [Project brief](docs/PROJECT.md), [roadmap](ROADMAP.md), [governance](GOVERNANCE.md), [support](SUPPORT.md), [code of conduct](CODE_OF_CONDUCT.md)

## License

[MIT](LICENSE)

// Contract fixture for `pnpm contract:snapshot` / `pnpm contract:check` (dogfoods `tupik-contract`).
//
// A reference app built only from the public API of the built packages. It pins what
// `@tupik/core` exposes as the route contract: prefix/path normalisation, every verb plus
// `route()`, multi-module `register(a, b)`, middleware scoping and which schema slots /
// response statuses are declared. A change in core that alters any of these shows up as a
// diff against `contract/baseline.json`; removals and new required inputs fail CI.
//
// Imports point at `dist/`, so run `pnpm build` first.
import { createApp, createModule } from '../packages/core/dist/index.mjs';
import { cors, helmet, rateLimit } from '../packages/middleware/dist/index.mjs';

/**
 * Minimal Standard Schema v1 (identity validator). The optional JSON Schema is what the contract reads for
 * required fields and enums; without it only the slot presence matters.
 */
const any = (vendor, jsonSchema) => ({ '~standard': { version: 1, vendor, validate: (value) => ({ value }) }, ...(jsonSchema === undefined ? {} : { jsonSchema }) });
const object = (properties, required = []) => ({ type: 'object', properties, required });

const health = createModule().access('public')
  .get('/health', { handler: (ctx) => ctx.json({ ok: true }) })
  .head('/health', { handler: () => new Response(null, { status: 200 }) });

const users = createModule('/users').access('public')
  .use(rateLimit({ windowMs: 60_000, limit: 100, trust: 'cloudflare' }))
  .get('/', { schema: { query: any('query', object({ q: { type: 'string' }, sort: { enum: ['asc', 'desc'] } }, ['q'])), response: { 200: any('list') } }, handler: () => [] })
  .get('/:id', { schema: { params: any('params'), response: { 200: any('user'), 404: any('problem') } }, handler: (ctx) => ({ id: ctx.params.id }) })
  .post('/', { schema: { body: any('body', object({ email: { type: 'string' }, name: { type: 'string' } }, ['email'])), response: { 201: any('user', object({ id: { type: 'string' }, email: { type: 'string' } }, ['id'])), 400: any('problem') } }, handler: (ctx) => ctx.status(201).json(ctx.body) })
  .put('/:id', { schema: { params: any('params'), body: any('body') }, handler: () => ({ updated: true }) })
  .patch('/:id', { schema: { params: any('params'), body: any('body'), headers: any('headers') }, handler: () => ({ patched: true }) })
  .delete('/:id', { schema: { params: any('params'), response: { 204: any('empty') } }, handler: () => new Response(null, { status: 204 }) });

const files = createModule('/files/').access('public')
  .route('GET', '/*', { handler: () => 'file' })
  .options('/upload', { handler: () => new Response(null, { status: 204 }) });

const api = createModule('/api/v1').access('public')
  .use(cors({ origin: '*' }))
  .get('/orgs/:org/repos/:repo', { handler: (ctx) => ctx.params })
  .options('/orgs/:org/repos/:repo', { handler: () => new Response(null, { status: 204 }) });

export const app = createApp().use(helmet()).register(health, users).register(files, api);
export default app;

import { agentFiles } from './agent-files.js';

export const TEMPLATES = ['node', 'bun', 'workers'] as const;

export type TemplateName = (typeof TEMPLATES)[number];

/** Relative path -> file contents. */
export type FileMap = Readonly<Record<string, string>>;

export const TUPIK_RANGE = '^1.24.12';

/** Pinned so generated projects are reproducible across days. */
export const COMPATIBILITY_DATE = '2025-11-01';

/** The `tupik` CLI run through a TypeScript-aware runtime, so it can import `src/app.ts`. */
const TUPIK_BIN = 'node_modules/@tupik/openapi/bin/tupik.mjs';

export function isTemplate(value: string): value is TemplateName {
  return (TEMPLATES as readonly string[]).includes(value);
}

interface TemplateSpec {
  readonly adapter: string;
  readonly scripts: Readonly<Record<string, string>>;
  readonly devDependencies: Readonly<Record<string, string>>;
  readonly types: readonly string[];
  /** Runs a `.mjs` bin that imports TypeScript (`src/app.ts`). */
  readonly tsRunner: string;
  /** Name shown in the hello message and the README. */
  readonly runtime: string;
  readonly run: string;
  /** `src/index.ts`: serves the app from `src/app.ts`. */
  readonly entry: string;
}

const SPECS: Readonly<Record<TemplateName, TemplateSpec>> = {
  node: {
    adapter: '@tupik/node',
    scripts: { dev: 'tsx watch src/index.ts', build: 'tsc', start: 'node dist/index.js', typecheck: 'tsc --noEmit' },
    devDependencies: { '@types/node': '^22.0.0', tsx: '^4.19.0', typescript: '^5.6.0' },
    types: ['node'],
    tsRunner: 'tsx',
    runtime: 'Node.js',
    run: 'npm run dev',
    entry: `import { serve } from '@tupik/node';
import { app } from './app.js';

const port = Number(process.env['PORT'] ?? 3000);
const server = serve(app, { port });

server.on('listening', () => {
  console.log('Tupik listening on http://127.0.0.1:' + port);
});
`,
  },
  bun: {
    adapter: '@tupik/bun',
    scripts: { dev: 'bun --watch run src/index.ts', start: 'bun run src/index.ts', typecheck: 'tsc --noEmit' },
    devDependencies: { '@types/bun': '^1.4.5', typescript: '^5.6.0' },
    types: ['bun'],
    tsRunner: 'bun',
    runtime: 'Bun',
    run: 'bun run src/index.ts',
    entry: `import { serveBun } from '@tupik/bun';
import { app } from './app.js';

// serveBun wraps Bun.serve with the app's fetch handler.
const port = Number(process.env['PORT'] ?? 3000);
serveBun(app, { port });

console.log('Tupik listening on http://localhost:' + port);
`,
  },
  workers: {
    adapter: '@tupik/edge',
    scripts: { dev: 'wrangler dev', deploy: 'wrangler deploy', typecheck: 'tsc --noEmit' },
    devDependencies: { '@cloudflare/workers-types': '^5.0.0', tsx: '^4.19.0', typescript: '^5.6.0', wrangler: '^4.0.0' },
    types: ['@cloudflare/workers-types'],
    tsRunner: 'tsx',
    runtime: 'Cloudflare Workers',
    run: 'npm run dev',
    entry: `import { createEdgeWorker } from '@tupik/edge';
import { app } from './app.js';

export default createEdgeWorker(app);
`,
  },
};

/** `src/app.ts`, shared by every template: runtime-free, so `tupik audit` can import it. */
function appSource(spec: TemplateSpec): string {
  return `import { createApp, createModule } from '@tupik/core';

interface User {
  id: string;
}

// The principal type every route sees as \`ctx.principal\`.
declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

// Every route declares who may call it (\`access\`): see AGENTS.md.
const hello = createModule()
  .get('/', { access: 'public', handler: () => ({ message: 'Hello from Tupik on ${spec.runtime}' }) })
  .get('/hello/:name', { access: 'public', handler: (ctx) => ctx.json({ hello: ctx.params.name }) });

const me = createModule('/me').get('/', {
  access: 'authenticated',
  handler: (ctx) => ({ id: ctx.principal.id }),
});

export const app = createApp({
  // Return the signed-in principal (from a session cookie or a verified JWT) or null.
  // While it returns null, routes with access 'authenticated' answer 401.
  authenticate: (): User | null => null,
}).register(hello, me);
`;
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2) + '\n';
}

function packageJson(name: string, spec: TemplateSpec): string {
  return json({
    name,
    version: '0.0.0',
    private: true,
    type: 'module',
    scripts: {
      ...spec.scripts,
      audit: `${spec.tsRunner} ${TUPIK_BIN} audit src/app.ts`,
      routes: `${spec.tsRunner} ${TUPIK_BIN} routes src/app.ts`,
      request: `${spec.tsRunner} ${TUPIK_BIN} request src/app.ts`,
      'data-map': `${spec.tsRunner} ${TUPIK_BIN} data-map src/app.ts --out docs/data-map.md`,
      contract: `${spec.tsRunner} ${TUPIK_BIN} contract check src/app.ts --baseline contract/baseline.json --fail-on-breaking --fail-on-weakening`,
      // Manager-agnostic: bare binaries from node_modules/.bin, no package-manager `run`.
      check: `tsc --noEmit && ${spec.tsRunner} ${TUPIK_BIN} contract check src/app.ts --baseline contract/baseline.json --fail-on-breaking --fail-on-weakening && ${spec.tsRunner} ${TUPIK_BIN} audit src/app.ts`,
    },
    dependencies: { '@tupik/core': TUPIK_RANGE, [spec.adapter]: TUPIK_RANGE },
    devDependencies: { ...spec.devDependencies, '@tupik/openapi': TUPIK_RANGE, '@tupik/testing': TUPIK_RANGE },
  });
}

function tsconfig(spec: TemplateSpec): string {
  return json({
    compilerOptions: {
      target: 'ES2022',
      module: 'NodeNext',
      moduleResolution: 'NodeNext',
      lib: ['ES2023', 'DOM', 'DOM.Iterable'],
      types: spec.types,
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      noImplicitOverride: true,
      skipLibCheck: true,
      outDir: 'dist',
      rootDir: 'src',
    },
    include: ['src'],
  });
}

function readme(name: string, template: TemplateName, spec: TemplateSpec): string {
  const install = template === 'bun' ? 'bun install' : 'npm install';
  return `# ${name}

A [Tupik](https://tupik.org) app for ${spec.runtime} (template \`${template}\`).

\`\`\`sh
${install}
${spec.run}
\`\`\`

Then open http://localhost:${template === 'workers' ? '8787' : '3000'}/hello/tupik.

Routes live in \`src/app.ts\`, built with \`createModule()\` and mounted with \`createApp().register()\`;
\`src/index.ts\` serves the app on ${spec.runtime}.
Every route declares \`access\` (\`'public'\`, \`'authenticated'\` or a policy); a route without it does not compile.

\`npm run audit\` checks the routes (public routes, personal data, writes without rate limit, ids without an owner rule);
\`npm run data-map\` writes the personal data map to \`docs/data-map.md\`;
\`npm run contract\` diffs the route contract against \`contract/baseline.json\`. \`npm run check\` runs the typecheck,
the contract check and the audit. Rules for coding agents: \`AGENTS.md\`.
`;
}

const GITIGNORE = `node_modules
dist
.wrangler
.dev.vars
.env
*.log
`;

function wrangler(name: string): string {
  return `{
  // Cloudflare Workers configuration: https://developers.cloudflare.com/workers/wrangler/configuration/
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": ${JSON.stringify(name)},
  "main": "src/index.ts",
  "compatibility_date": "${COMPATIBILITY_DATE}"
}
`;
}

/** Build every file of a template in memory; writing is the CLI's job. */
export function renderTemplate(template: TemplateName, name: string): FileMap {
  const spec = SPECS[template];
  const files: Record<string, string> = {
    'package.json': packageJson(name, spec),
    'tsconfig.json': tsconfig(spec),
    'src/app.ts': appSource(spec),
    'src/index.ts': spec.entry,
    'README.md': readme(name, template, spec),
    'contract/baseline.json': TEMPLATE_CONTRACT_BASELINE,
    '.gitignore': GITIGNORE,
    ...agentFiles(name, spec.runtime, undefined, 'src/index.ts', true),
  };
  if (template === 'workers') files['wrangler.jsonc'] = wrangler(name);
  return files;
}

/** Contract baseline of the shared runtime templates (`src/app.ts` is runtime-free). */
const TEMPLATE_CONTRACT_BASELINE = `{
  "version": 2,
  "generatedWith": "@tupik/openapi",
  "routes": [
    {
      "method": "GET",
      "path": "/",
      "request": {
        "body": false,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [],
      "access": "public",
      "auth": "none",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": false
    },
    {
      "method": "GET",
      "path": "/hello/:name",
      "request": {
        "body": false,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [],
      "access": "public",
      "auth": "none",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": false
    },
    {
      "method": "GET",
      "path": "/me",
      "request": {
        "body": false,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [],
      "access": "authenticated",
      "auth": "required",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": false
    }
  ]
}
`;

/** Verbatim sources of `examples/<name>` (plus its contract baseline), embedded as strings like the templates above. */
const EXAMPLE_FILES: Readonly<Record<ExampleName, Readonly<Record<string, string>>>> = {
  "minimal": {
    "src/app.ts": `import { createApp, createModule, defineErrors } from '@tupik/core';
import * as s from '@tupik/schema/builders';

export interface User {
  id: string;
  name: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const Book = s.object({ id: s.string(), title: s.string(), author: s.string() });
type Book = s.Infer<typeof Book>;

const BOOKS: readonly Book[] = [
  { id: 'b1', title: 'Dom Casmurro', author: 'Machado de Assis' },
  { id: 'b2', title: 'Grande Sertão: Veredas', author: 'Guimarães Rosa' },
  { id: 'b3', title: 'Memórias Póstumas de Brás Cubas', author: 'Machado de Assis' },
];

/** Demo sign-in: a fixed bearer token per user. Use \`session()\` or \`jwt()\` from @tupik/middleware in a real app. */
const USERS_BY_BEARER: Readonly<Record<string, User>> = {
  'demo-ana': { id: 'ana', name: 'Ana' },
  'demo-bia': { id: 'bia', name: 'Bia' },
};

const errors = defineErrors({
  BOOK_NOT_FOUND: { status: 404, title: 'Book not found' },
});

const catalog = createModule('/books', { access: 'public' })
  .get('/', {
    schema: { query: s.object({ author: s.string({ max: 100 }).optional() }), response: { 200: s.array(Book) } },
    handler: (ctx) => BOOKS.filter((book) => ctx.query.author === undefined || book.author === ctx.query.author),
  })
  .get('/:id', {
    schema: { params: s.object({ id: s.string({ max: 20 }) }), response: { 200: Book } },
    errors: [errors.BOOK_NOT_FOUND],
    handler: (ctx) => BOOKS.find((book) => book.id === ctx.params.id) ?? ctx.fail('BOOK_NOT_FOUND'),
  });

const account = createModule('/me', { access: 'authenticated' }).get('/', {
  handler: (ctx) => ({ id: ctx.principal.id, name: ctx.principal.name }),
});

const health = createModule().get('/health', { access: 'public', handler: () => ({ ok: true }) });

export const app = createApp({
  authenticate: (ctx) => {
    const token = ctx.req.headers.get('authorization')?.replace(/^Bearer /, '');
    return token === undefined ? null : (USERS_BY_BEARER[token] ?? null);
  },
}).register(health, catalog, account);

export default app;
`,
    "src/server.ts": `import { serve } from '@tupik/node';
import { app } from './app.js';

const port = Number(process.env['PORT'] ?? 3000);
serve(app, { port });
console.log(\`minimal example on http://127.0.0.1:\${port}\`);
`,
    "test/app.test.ts": `import { createTestApp } from '@tupik/testing';
import type { InjectResponse } from '@tupik/testing';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';

const t = createTestApp(app);
const asAna = { headers: { authorization: 'Bearer demo-ana' } };

/** Status and \`code\` of an RFC 9457 problem response. */
function problem(response: InjectResponse): { status: number; code: unknown } {
  expect(response.header('content-type')).toMatch(/^application\\/problem\\+json/);
  return { status: response.status, code: response.json<{ code?: unknown }>().code };
}

describe('minimal example', () => {
  it('answers the health check', async () => {
    expect((await t.get('/health')).body).toEqual({ ok: true });
  });

  it('lists and filters the catalog', async () => {
    expect((await t.get('/books')).json<unknown[]>()).toHaveLength(3);
    const byAuthor = await t.get('/books', { query: { author: 'Guimarães Rosa' } });
    expect(byAuthor.body).toEqual([{ id: 'b2', title: 'Grande Sertão: Veredas', author: 'Guimarães Rosa' }]);
  });

  it('answers a missing book with the declared error code', async () => {
    expect((await t.get('/books/b1')).status).toBe(200);
    expect(problem(await t.get('/books/nope'))).toEqual({ status: 404, code: 'BOOK_NOT_FOUND' });
  });

  it('rejects invalid input with 400', async () => {
    expect(problem(await t.get('/books/' + 'x'.repeat(30))).status).toBe(400);
  });

  it('requires a principal on /me', async () => {
    expect(problem(await t.get('/me'))).toEqual({ status: 401, code: 'UNAUTHORIZED' });
    expect(problem(await t.get('/me', { headers: { authorization: 'Bearer wrong' } })).status).toBe(401);
    expect((await t.get('/me', asAna)).body).toEqual({ id: 'ana', name: 'Ana' });
  });
});
`,
    'contract/baseline.json': `{
  "version": 2,
  "generatedWith": "@tupik/openapi",
  "routes": [
    {
      "method": "GET",
      "path": "/books",
      "request": {
        "body": false,
        "query": true,
        "params": false,
        "headers": false
      },
      "responses": [
        200
      ],
      "access": "public",
      "auth": "none",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": false,
      "schemas": {
        "query": {
          "fields": [
            "author"
          ],
          "required": [],
          "enums": {}
        },
        "response.200": {
          "fields": [
            "[].author",
            "[].id",
            "[].title"
          ],
          "required": [
            "[].author",
            "[].id",
            "[].title"
          ],
          "enums": {}
        }
      }
    },
    {
      "method": "GET",
      "path": "/books/:id",
      "request": {
        "body": false,
        "query": false,
        "params": true,
        "headers": false
      },
      "responses": [
        200
      ],
      "access": "public",
      "auth": "none",
      "dataClasses": [],
      "errors": [
        "BOOK_NOT_FOUND:404"
      ],
      "unshaped": [],
      "rateLimited": false,
      "schemas": {
        "params": {
          "fields": [
            "id"
          ],
          "required": [
            "id"
          ],
          "enums": {}
        },
        "response.200": {
          "fields": [
            "author",
            "id",
            "title"
          ],
          "required": [
            "author",
            "id",
            "title"
          ],
          "enums": {}
        }
      }
    },
    {
      "method": "GET",
      "path": "/health",
      "request": {
        "body": false,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [],
      "access": "public",
      "auth": "none",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": false
    },
    {
      "method": "GET",
      "path": "/me",
      "request": {
        "body": false,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [],
      "access": "authenticated",
      "auth": "required",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": false
    }
  ]
}
`,
  },
  "webhooks": {
    "src/app.ts": `import { createApp, createModule } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { apiKey, idempotency, rateLimit, webhookSignature } from '@tupik/middleware';
import type { ApiKeyRecord, TtlStore } from '@tupik/middleware';
import * as s from '@tupik/schema/builders';

export interface Merchant {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: Merchant;
  }
}

export interface WebhookEvent {
  source: 'github' | 'stripe';
  type: string;
  deliveryId: string;
}

export interface WebhooksConfig {
  githubSecret: string;
  stripeSecret: string;
  /** Delivery ids and idempotent responses: \`MemoryTtlStore\` on one instance, \`D1TtlStore\` on Workers. */
  store: TtlStore;
  /** Finds a merchant API key by its SHA-256 (see \`generateApiKey\`). */
  findApiKey: (hash: string) => ApiKeyRecord<Merchant> | undefined;
  /** Where verified events go (a queue, a table...). */
  onEvent: (event: WebhookEvent) => void | Promise<void>;
}

const GithubHeaders = s.object({ 'x-github-event': s.string({ max: 64 }), 'x-github-delivery': s.string({ max: 64 }) });
const StripeEvent = s.object({ id: s.string({ max: 255 }), type: s.string({ max: 255 }) });
const RefundRequest = s.object({ orderId: s.string({ max: 64 }), amountCents: s.number({ int: true, min: 1, max: Number.MAX_SAFE_INTEGER }) });

export function createWebhooksApp(config: WebhooksConfig) {
  const github = createModule('/webhooks/github', { access: 'public' })
    // GitHub sends no timestamp: replays are caught by the delivery id (\`x-github-delivery\`) in \`store\`.
    .use(webhookSignature({ preset: 'github', secret: config.githubSecret, store: config.store }))
    .post('/', {
      schema: { headers: GithubHeaders },
      handler: async (ctx) => {
        await config.onEvent({ source: 'github', type: ctx.headers['x-github-event'], deliveryId: ctx.headers['x-github-delivery'] });
        return { received: true };
      },
    });

  const stripe = createModule('/webhooks/stripe', { access: 'public' })
    // Stripe signs \`t=<timestamp>\`: older than 5 minutes is refused; the event id dedups retries.
    .use(webhookSignature({ preset: 'stripe', secret: config.stripeSecret, store: config.store }))
    .post('/', {
      schema: { body: StripeEvent },
      handler: async (ctx) => {
        await config.onEvent({ source: 'stripe', type: ctx.body.type, deliveryId: ctx.body.id });
        return { received: true };
      },
    });

  const keys = apiKey<Merchant>({ prefix: 'tpk_', lookup: config.findApiKey });
  // \`getPrincipal()\` runs \`authenticate\` (once per request) from middleware, so the limiter and the idempotency
  // keys are per merchant although \`access\` comes after them.
  const merchantId = async (ctx: TupikContext): Promise<string | undefined> => (await ctx.getPrincipal())?.id;
  let refundCount = 0;

  const refunds = createModule('/refunds', { access: 'authenticated' })
    .use(keys)
    .use(rateLimit({ windowMs: 60_000, limit: 30, keyGenerator: merchantId }))
    .use(idempotency({ store: config.store, principal: merchantId, required: true }))
    .post('/', {
      schema: { body: RefundRequest },
      handler: (ctx) => {
        refundCount += 1;
        return ctx.status(201).json({ id: \`re_\${refundCount}\`, merchantId: ctx.principal.id, ...ctx.body });
      },
    });

  // Only \`/refunds\` needs a principal, and \`keys\` (its first middleware) already verified the API key there.
  return createApp({ authenticate: (ctx) => keys.get(ctx).principal }).register(github, stripe, refunds);
}
`,
    "src/server.ts": `import { defineEnv, number, secret, string } from '@tupik/env';
import { MemoryTtlStore } from '@tupik/middleware';
import { serve } from '@tupik/node';
import { createWebhooksApp } from './app.js';

const env = defineEnv({
  GITHUB_WEBHOOK_SECRET: secret({ minLength: 16 }),
  STRIPE_WEBHOOK_SECRET: secret({ minLength: 16 }),
  /** \`hashApiKey(key)\` of the one merchant key this demo accepts. */
  MERCHANT_KEY_HASH: string({ minLength: 64 }),
  PORT: number({ integer: true, default: 3000 }),
}).parse();

const app = createWebhooksApp({
  githubSecret: env.GITHUB_WEBHOOK_SECRET,
  stripeSecret: env.STRIPE_WEBHOOK_SECRET,
  store: new MemoryTtlStore(),
  findApiKey: (hash) => (hash === env.MERCHANT_KEY_HASH ? { hash, principal: { id: 'merchant-1' }, scopes: [] } : undefined),
  onEvent: (event) => console.log('webhook', event.source, event.type),
});

serve(app, { port: env.PORT });
`,
    "test/support.ts": `// Test wiring, also loaded by \`tupik audit\` and \`tupik fuzz\` (see package.json).
import { createHmac } from 'node:crypto';
import { generateApiKey, MemoryTtlStore } from '@tupik/middleware';
import { createTestApp } from '@tupik/testing';
import { createWebhooksApp } from '../src/app.js';
import type { WebhookEvent } from '../src/app.js';

export const SECRETS = { github: 'github-test-secret', stripe: 'stripe-test-secret' } as const;

export const merchantKey = await generateApiKey('tpk_');
export const events: WebhookEvent[] = [];

export const app = createWebhooksApp({
  githubSecret: SECRETS.github,
  stripeSecret: SECRETS.stripe,
  store: new MemoryTtlStore(),
  findApiKey: (hash) => (hash === merchantKey.hash ? { hash, principal: { id: 'merchant-1' }, scopes: [] } : undefined),
  onEvent: (event) => {
    events.push(event);
  },
});
export default app;

export const t = createTestApp(app);

export function hmacHex(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

/** Headers GitHub sends with a delivery. */
export function githubHeaders(body: string, deliveryId: string, secret: string = SECRETS.github): Record<string, string> {
  return {
    'content-type': 'application/json',
    'x-github-event': 'push',
    'x-github-delivery': deliveryId,
    'x-hub-signature-256': 'sha256=' + hmacHex(secret, body),
  };
}

/** Headers Stripe sends: \`t=<unix seconds>,v1=<hmac of "t.body">\`. */
export function stripeHeaders(body: string, sentAt: Date = new Date()): Record<string, string> {
  const t = Math.floor(sentAt.getTime() / 1000);
  return { 'content-type': 'application/json', 'stripe-signature': \`t=\${t},v1=\${hmacHex(SECRETS.stripe, \`\${t}.\${body}\`)}\` };
}
`,
    "test/webhooks.test.ts": `import { beforeEach, describe, expect, it } from 'vitest';
import { events, githubHeaders, stripeHeaders, t } from './support.js';

beforeEach(() => {
  events.length = 0;
});

describe('GitHub webhook', () => {
  const body = JSON.stringify({ ref: 'refs/heads/main' });

  it('accepts a valid signature', async () => {
    const res = await t.post('/webhooks/github', body, { headers: githubHeaders(body, 'gh-1') });
    expect(res.status).toBe(200);
    expect(events).toEqual([{ source: 'github', type: 'push', deliveryId: 'gh-1' }]);
  });

  it('refuses a body signed with another secret, or changed after signing', async () => {
    const forged = await t.post('/webhooks/github', body, { headers: githubHeaders(body, 'gh-2', 'not-the-secret') });
    const tampered = await t.post('/webhooks/github', body.replace('main', 'prod'), { headers: githubHeaders(body, 'gh-3') });
    expect([forged.status, tampered.status]).toEqual([401, 401]);
    expect(forged.json<{ code: string }>().code).toBe('WEBHOOK_SIGNATURE_INVALID');
    expect(events).toEqual([]);
  });

  it('runs a duplicate delivery once', async () => {
    await t.post('/webhooks/github', body, { headers: githubHeaders(body, 'gh-4') });
    const again = await t.post('/webhooks/github', body, { headers: githubHeaders(body, 'gh-4') });
    expect(again.body).toEqual({ duplicate: true });
    expect(events).toHaveLength(1);
  });
});

describe('Stripe webhook', () => {
  const event = (id: string): string => JSON.stringify({ id, type: 'charge.refunded' });

  it('accepts a fresh, valid signature', async () => {
    const res = await t.post('/webhooks/stripe', event('evt_1'), { headers: stripeHeaders(event('evt_1')) });
    expect(res.status).toBe(200);
    expect(events).toEqual([{ source: 'stripe', type: 'charge.refunded', deliveryId: 'evt_1' }]);
  });

  it('refuses a replay of an old, correctly signed request', async () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60_000);
    const res = await t.post('/webhooks/stripe', event('evt_2'), { headers: stripeHeaders(event('evt_2'), tenMinutesAgo) });
    expect(res.status).toBe(401);
    expect(events).toEqual([]);
  });

  it('runs a retried event once', async () => {
    await t.post('/webhooks/stripe', event('evt_3'), { headers: stripeHeaders(event('evt_3')) });
    const retry = await t.post('/webhooks/stripe', event('evt_3'), { headers: stripeHeaders(event('evt_3')) });
    expect(retry.body).toEqual({ duplicate: true });
    expect(events).toHaveLength(1);
  });
});
`,
    "test/refunds.test.ts": `import { describe, expect, it } from 'vitest';
import { merchantKey, t } from './support.js';

const refund = { orderId: 'ord_1', amountCents: 1500 };
const asMerchant = (key: string): { headers: Record<string, string> } => ({
  headers: { authorization: \`Bearer \${merchantKey.key}\`, 'idempotency-key': key },
});

describe('POST /refunds with Idempotency-Key', () => {
  it('replays the first response for a retried key', async () => {
    const first = await t.post('/refunds', refund, asMerchant('k-1'));
    const retry = await t.post('/refunds', refund, asMerchant('k-1'));
    expect(first.status).toBe(201);
    expect(retry.body).toEqual(first.body);
    expect(retry.header('idempotent-replayed')).toBe('true');
  });

  it('refuses the same key with another body', async () => {
    await t.post('/refunds', refund, asMerchant('k-2'));
    const reused = await t.post('/refunds', { ...refund, amountCents: 9900 }, asMerchant('k-2'));
    expect(reused.status).toBe(422);
    expect(reused.json<{ code: string }>().code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('needs an API key and an Idempotency-Key', async () => {
    expect((await t.post('/refunds', refund, { headers: { 'idempotency-key': 'k-3' } })).status).toBe(401);
    const noKey = await t.post('/refunds', refund, { headers: { authorization: \`Bearer \${merchantKey.key}\` } });
    expect(noKey.json<{ code: string }>().code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });
});
`,
    'contract/baseline.json': `{
  "version": 2,
  "generatedWith": "@tupik/openapi",
  "routes": [
    {
      "method": "POST",
      "path": "/refunds",
      "request": {
        "body": true,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [],
      "access": "authenticated",
      "auth": "required",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": true,
      "requiredBody": [
        "amountCents",
        "orderId"
      ],
      "schemas": {
        "body": {
          "fields": [
            "amountCents",
            "orderId"
          ],
          "required": [
            "amountCents",
            "orderId"
          ],
          "enums": {}
        }
      }
    },
    {
      "method": "POST",
      "path": "/webhooks/github",
      "request": {
        "body": false,
        "query": false,
        "params": false,
        "headers": true
      },
      "responses": [],
      "access": "public",
      "auth": "none",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": false,
      "schemas": {
        "headers": {
          "fields": [
            "x-github-delivery",
            "x-github-event"
          ],
          "required": [
            "x-github-delivery",
            "x-github-event"
          ],
          "enums": {}
        }
      }
    },
    {
      "method": "POST",
      "path": "/webhooks/stripe",
      "request": {
        "body": true,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [],
      "access": "public",
      "auth": "none",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": false,
      "requiredBody": [
        "id",
        "type"
      ],
      "schemas": {
        "body": {
          "fields": [
            "id",
            "type"
          ],
          "required": [
            "id",
            "type"
          ],
          "enums": {}
        }
      }
    }
  ]
}
`,
  },
  "realtime": {
    "src/app.ts": `import { createApp, createModule } from '@tupik/core';
import { rateLimit } from '@tupik/middleware';
import { upgradeWebSocket } from '@tupik/node';
import * as s from '@tupik/schema/builders';
import { z } from 'zod';
import { createHub } from './hub.js';
import type { ChatEvent, Hub } from './hub.js';

export interface User {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

/** Demo sign-in: a fixed bearer token per user. Browsers would send a session cookie instead (it reaches the WebSocket gate too). */
const USERS_BY_BEARER: Readonly<Record<string, User>> = { 'demo-ana': { id: 'ana' }, 'demo-bia': { id: 'bia' } };

export function userOf(request: Request): User | null {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
  return token === undefined ? null : (USERS_BY_BEARER[token] ?? null);
}

// Zod for the message text and the body that holds it: \`trim()\` changes the value, and the builders never transform.
export const MessageText = z.string().trim().min(1).max(500);

const encoder = new TextEncoder();
const sseFrame = (event: ChatEvent): Uint8Array => encoder.encode(\`id: \${event.id}\\nevent: message\\ndata: \${JSON.stringify(event)}\\n\\n\`);

export interface RealtimeOptions {
  hub?: Hub;
  /** Reconnect delay the SSE client is told to use (\`retry:\`). Default 3000 ms. */
  retryMs?: number;
}

export function createRealtimeApp(options: RealtimeOptions = {}) {
  const hub = options.hub ?? createHub();
  const retryMs = options.retryMs ?? 3000;

  const realtime = createModule('', { access: 'authenticated' })
    // Server-Sent Events: replays what the client missed (\`Last-Event-ID\`), then streams live events.
    .get('/events', {
      schema: { headers: s.object({ 'last-event-id': s.number({ coerce: true, int: true, min: 0, max: Number.MAX_SAFE_INTEGER }).default(0) }) },
      handler: (ctx) => {
        let unsubscribe = (): void => {};
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode(\`retry: \${retryMs}\\n\\n\`));
            for (const event of hub.since(ctx.headers['last-event-id'])) controller.enqueue(sseFrame(event));
            unsubscribe = hub.subscribe((event) => controller.enqueue(sseFrame(event)), () => controller.close());
          },
          cancel: () => unsubscribe(),
        });
        return ctx.header('content-type', 'text/event-stream').header('cache-control', 'no-store').stream(stream);
      },
    })
    // WebSocket: the upgrade request runs this route like any other (rate limit, \`access\`), so an
    // anonymous client gets its 401 before the handshake. \`@tupik/node\` switches protocols afterwards.
    .get('/ws', {
      handler: (ctx) => {
        const userId = ctx.principal.id;
        let unsubscribe = (): void => {};
        return upgradeWebSocket(ctx, {
          open: (ws) => {
            unsubscribe = hub.subscribe((event) => ws.send(JSON.stringify(event)), () => ws.close(1012, 'restarting'));
          },
          message: (_ws, data) => {
            const text = MessageText.safeParse(String(data));
            if (text.success) hub.publish(userId, text.data);
          },
          close: () => unsubscribe(),
        }, { maxPayload: 4096 });
      },
    })
    .post('/messages', {
      schema: { body: z.object({ text: MessageText }) },
      handler: (ctx) => ctx.status(201).json(hub.publish(ctx.principal.id, ctx.body.text)),
    });

  const app = createApp({ authenticate: (ctx) => userOf(ctx.req) })
    // \`getPrincipal()\` runs \`authenticate\` once per request, so the limiter can key on the user before \`access\`.
    .use(rateLimit({ windowMs: 60_000, limit: 120, keyGenerator: async (ctx) => (await ctx.getPrincipal())?.id }))
    .register(realtime);
  return { app, hub };
}

export const { app } = createRealtimeApp();
export default app;
`,
    "src/hub.ts": `export interface ChatEvent {
  id: number;
  from: string;
  text: string;
}

type Listener = (event: ChatEvent) => void;

/** Recent events kept for \`Last-Event-ID\` resumes. */
const BACKLOG = 100;

/** In-process pub/sub. With several instances, put Redis, a queue or a Durable Object behind the same interface. */
export function createHub() {
  const backlog: ChatEvent[] = [];
  const subscribers = new Map<Listener, () => void>();
  let lastId = 0;

  return {
    publish(from: string, text: string): ChatEvent {
      lastId += 1;
      const event = { id: lastId, from, text };
      backlog.push(event);
      if (backlog.length > BACKLOG) backlog.shift();
      for (const listener of subscribers.keys()) listener(event);
      return event;
    },
    /** Events after \`id\` still in the backlog. */
    since(id: number): ChatEvent[] {
      return backlog.filter((event) => event.id > id);
    },
    /** \`close\` ends the connection when the hub shuts down; returns the unsubscribe function. */
    subscribe(listener: Listener, close: () => void): () => void {
      subscribers.set(listener, close);
      return () => subscribers.delete(listener);
    },
    /** Closes every connection (a deploy or restart); clients reconnect on their own. */
    disconnectAll(): void {
      for (const close of [...subscribers.values()]) close();
      subscribers.clear();
    },
  };
}

export type Hub = ReturnType<typeof createHub>;
`,
    "src/server.ts": `import { serve } from '@tupik/node';
import { createRealtimeApp } from './app.js';

const port = Number(process.env['PORT'] ?? 3000);
const { app } = createRealtimeApp();
serve(app, { port });
console.log(\`realtime example: SSE on http://127.0.0.1:\${port}/events, WebSocket on ws://127.0.0.1:\${port}/ws\`);
`,
    "test/support.ts": `import { createRealtimeApp } from '../src/app.js';

/** Fast reconnects for the tests. */
export function realtime() {
  return createRealtimeApp({ retryMs: 10 });
}

export const BEARERS = { ana: 'Bearer demo-ana', bia: 'Bearer demo-bia' } as const;
`,
    "test/sse.test.ts": `import { connectSse } from '@tupik/client';
import { createTestApp } from '@tupik/testing';
import { describe, expect, it } from 'vitest';
import { BEARERS, realtime } from './support.js';

describe('Server-Sent Events', () => {
  it('resumes from Last-Event-ID after the server drops the stream', async () => {
    const { app, hub } = realtime();
    hub.publish('bia', 'before you connected');
    const abort = new AbortController();
    const events = connectSse('http://chat.local/events', {
      fetch: (input, init) => app.fetch(new Request(input, init)),
      headers: { authorization: BEARERS.ana },
      lastEventId: '1',
      // The server's \`retry: 10\` frame (no data) sets the reconnect delay.
      reconnect: true,
      signal: abort.signal,
    });

    const posts = createTestApp(app);
    await posts.post('/messages', { text: 'first' }, { headers: { authorization: BEARERS.bia } });
    expect((await events.next()).value).toMatchObject({ id: '2', data: JSON.stringify({ id: 2, from: 'bia', text: 'first' }) });

    hub.disconnectAll();
    hub.publish('bia', 'sent while you were away');
    // The client reconnects with Last-Event-ID: 2 and gets the missed event from the backlog.
    expect((await events.next()).value).toMatchObject({ id: '3' });
    abort.abort();
  });

  it('refuses an anonymous stream', async () => {
    const { app } = realtime();
    const events = connectSse('http://chat.local/events', { fetch: (input, init) => app.fetch(new Request(input, init)) });
    await expect(events.next()).rejects.toThrow('401');
  });
});
`,
    "test/websocket.test.ts": `import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createWebSocket } from '@tupik/client';
import type { ReconnectingWebSocket, WebSocketEventType } from '@tupik/client';
import { serve } from '@tupik/node';
import { afterAll, describe, expect, it } from 'vitest';
import type { ChatEvent } from '../src/hub.js';
import { BEARERS, realtime } from './support.js';

const { app, hub } = realtime();
const server = serve(app, { port: 0 });
await once(server, 'listening');
const url = \`ws://127.0.0.1:\${(server.address() as AddressInfo).port}/ws\`;

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

/** Node's built-in client (undici) takes \`headers\` as a non-standard option, like a mobile or server client. */
const NodeWebSocket = globalThis.WebSocket as unknown as new (url: string, init?: { headers?: Record<string, string> }) => WebSocket;

function signedIn(bearer: string) {
  return class extends NodeWebSocket {
    constructor(address: string) {
      super(address, { headers: { authorization: bearer } });
    }
  };
}

/** Next event of \`type\` on the socket (listeners survive reconnects). */
function next(socket: ReconnectingWebSocket, type: WebSocketEventType): Promise<unknown> {
  return new Promise((resolve) => {
    const listener = (event: unknown): void => {
      socket.removeEventListener(type, listener);
      resolve(event);
    };
    socket.addEventListener(type, listener);
  });
}

async function nextMessage(socket: ReconnectingWebSocket): Promise<ChatEvent> {
  const message = (await next(socket, 'message')) as { data: unknown };
  return JSON.parse(String(message.data)) as ChatEvent;
}

describe('WebSocket', () => {
  it('delivers messages and reconnects after the server closes the socket', async () => {
    const socket = createWebSocket(url, { WebSocket: signedIn(BEARERS.ana), reconnect: { baseDelayMs: 10 } });
    await next(socket, 'open');

    const echoed = nextMessage(socket);
    socket.send('hello from ana');
    expect(await echoed).toEqual({ id: 1, from: 'ana', text: 'hello from ana' });

    const reopened = next(socket, 'open');
    hub.disconnectAll();
    await reopened;
    const live = nextMessage(socket);
    hub.publish('bia', 'after the reconnect');
    expect((await live).text).toBe('after the reconnect');
    socket.close();
  });

  it('refuses the upgrade with 401 without a principal', async () => {
    // \`node:http\` shows the status of the refused handshake (the browser API only reports an error).
    const request = httpRequest(url.replace('ws:', 'http:'), {
      headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==' },
    });
    request.end();
    const [response] = (await once(request, 'response')) as [IncomingMessage];
    expect(response.statusCode).toBe(401);
    response.resume();

    // The client sees a failed handshake. On Node 24 it then moves to CLOSED; the Node 22 client fires \`error\`
    // but stays CONNECTING and never fires \`close\`, so the check is only that the socket never opens.
    const socket = new NodeWebSocket(url);
    let opened = false;
    socket.addEventListener('open', () => (opened = true));
    await new Promise((resolve) => socket.addEventListener('error', resolve, { once: true }));
    expect(opened).toBe(false);
    expect(socket.readyState).not.toBe(socket.OPEN);
    socket.close();
  });
});
`,
    'contract/baseline.json': `{
  "version": 2,
  "generatedWith": "@tupik/openapi",
  "routes": [
    {
      "method": "GET",
      "path": "/events",
      "request": {
        "body": false,
        "query": false,
        "params": false,
        "headers": true
      },
      "responses": [],
      "access": "authenticated",
      "auth": "required",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": true,
      "schemas": {
        "headers": {
          "fields": [
            "last-event-id"
          ],
          "required": [],
          "enums": {}
        }
      }
    },
    {
      "method": "POST",
      "path": "/messages",
      "request": {
        "body": true,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [],
      "access": "authenticated",
      "auth": "required",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": true,
      "requiredBody": [
        "text"
      ],
      "schemas": {
        "body": {
          "fields": [
            "text"
          ],
          "required": [
            "text"
          ],
          "enums": {}
        }
      }
    },
    {
      "method": "GET",
      "path": "/ws",
      "request": {
        "body": false,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [],
      "access": "authenticated",
      "auth": "required",
      "dataClasses": [],
      "errors": [],
      "unshaped": [],
      "rateLimited": true
    }
  ]
}
`,
  },
  "mcp-server": {
    "src/app.ts": `import { classify, createApp, createModule } from '@tupik/core';
import { createMcpServer } from '@tupik/mcp';
import * as s from '@tupik/schema/builders';

export interface Doctor {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: Doctor;
  }
}

// The classes live on the fields, so \`s.array(Patient)\` below (and a spread of \`Patient.entries\`) keeps them.
// \`.pii()\` and \`.secret()\` are builder methods; \`health\` is set with \`classify\`.
const Patient = s.object({ id: s.string(), name: s.string(), email: s.string().pii(), diagnosis: classify(s.string(), 'health') });
type Patient = s.Infer<typeof Patient>;

const PATIENTS: readonly (Patient & { doctorId: string })[] = [
  { id: 'p1', name: 'Ana', email: 'ana@example.com', diagnosis: 'asthma', doctorId: 'dr-costa' },
  { id: 'p2', name: 'Caio', email: 'caio@example.com', diagnosis: 'migraine', doctorId: 'dr-costa' },
  { id: 'p3', name: 'Bia', email: 'bia@example.com', diagnosis: 'diabetes', doctorId: 'dr-lima' },
];

/** Demo sign-in: the bearer token is the doctor id. Use a session or JWT in a real app. */
const DOCTORS = new Set(['dr-costa', 'dr-lima']);

const findPatient = (id: string) => PATIENTS.find((patient) => patient.id === id);
const PatientParams = s.object({ id: s.string({ max: 32 }) });
const ownedPatient = { owner: (ctx: { params: { id: string } }) => findPatient(ctx.params.id)?.doctorId };

const patients = createModule('/patients')
  .get('/', {
    access: 'authenticated',
    tags: ['mcp'],
    schema: { response: { 200: s.array(Patient) } },
    handler: (ctx) => PATIENTS.filter((patient) => patient.doctorId === ctx.principal.id),
  })
  .get('/:id', {
    access: ownedPatient,
    tags: ['mcp'],
    schema: { params: PatientParams, response: { 200: Patient } },
    handler: (ctx) => findPatient(ctx.params.id),
  })
  // Not tagged: the full chart stays in the doctor's own UI, never a tool.
  .get('/:id/chart', {
    access: ownedPatient,
    schema: { params: PatientParams, response: { 200: Patient } },
    handler: (ctx) => findPatient(ctx.params.id),
  });

export const app = createApp({
  authenticate: (ctx) => {
    const id = ctx.req.headers.get('authorization')?.replace(/^Bearer /, '');
    return id !== undefined && DOCTORS.has(id) ? { id } : null;
  },
}).register(patients);

export default app;

/** Tools are the routes tagged \`mcp\`; \`pii\` and \`health\` fields are removed unless \`allowDataClasses\` lists them. */
export const mcp = createMcpServer(app, {
  name: 'clinic',
  version: '1.0.0',
  instructions: 'Look up the patients of the signed-in doctor.',
});
`,
    "src/server.ts": `import { serve } from '@tupik/node';
import { app, mcp } from './app.js';

const port = Number(process.env['PORT'] ?? 3000);

// \`POST /mcp\` speaks MCP (Streamable HTTP); everything else is the REST API.
serve({ fetch: (request) => (new URL(request.url).pathname === '/mcp' ? mcp.fetch(request) : app.fetch(request)) }, { port });
console.log(\`MCP endpoint on http://127.0.0.1:\${port}/mcp\`);
`,
    "test/mcp.test.ts": `import { describe, expect, it } from 'vitest';
import { app, mcp } from '../src/app.js';

interface ToolResult {
  isError: boolean;
  content: { type: string; text: string }[];
  structuredContent?: unknown;
  _meta?: Record<string, unknown>;
}

let nextId = 1;

/** One JSON-RPC call to the MCP endpoint, as an MCP client signed in as \`doctor\` would send it. */
async function rpc<T>(method: string, params: unknown, doctor?: string): Promise<T> {
  const response = await mcp.fetch(new Request('http://clinic.local/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(doctor === undefined ? {} : { authorization: \`Bearer \${doctor}\` }) },
    body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
  }));
  return ((await response.json()) as { result: T }).result;
}

const getPatient = (id: string, doctor?: string): Promise<ToolResult> =>
  rpc('tools/call', { name: 'getPatientsById', arguments: { params: { id } } }, doctor);

describe('MCP server', () => {
  it('lists only the routes tagged mcp', async () => {
    const { tools } = await rpc<{ tools: { name: string }[] }>('tools/list', {});
    expect(tools.map((tool) => tool.name)).toEqual(['getPatients', 'getPatientsById']);
  });

  it('keeps the access rules of the route', async () => {
    expect((await getPatient('p1')).content[0]?.text).toContain('UNAUTHORIZED');
    expect((await getPatient('p1', 'dr-lima')).content[0]?.text).toContain('NOT_FOUND');
  });

  it('removes pii and health fields before they reach the model', async () => {
    const result = await getPatient('p1', 'dr-costa');
    expect(result.structuredContent).toEqual({ id: 'p1', name: 'Ana' });
    expect(result._meta).toEqual({ 'tupik/removed': ['diagnosis (health)', 'email (pii)'] });
    expect(JSON.stringify(result)).not.toMatch(/asthma|ana@example\\.com/);
  });

  it('strips lists too', async () => {
    const result = await rpc<ToolResult>('tools/call', { name: 'getPatients', arguments: {} }, 'dr-costa');
    expect(JSON.parse(result.content[0]?.text ?? 'null')).toEqual([
      { id: 'p1', name: 'Ana' },
      { id: 'p2', name: 'Caio' },
    ]);
  });

  it('still serves the full record to the doctor over the REST API', async () => {
    const response = await app.fetch(new Request('http://clinic.local/patients/p1', { headers: { authorization: 'Bearer dr-costa' } }));
    expect(await response.json()).toMatchObject({ diagnosis: 'asthma' });
  });
});
`,
    'contract/baseline.json': `{
  "version": 2,
  "generatedWith": "@tupik/openapi",
  "routes": [
    {
      "method": "GET",
      "path": "/patients",
      "request": {
        "body": false,
        "query": false,
        "params": false,
        "headers": false
      },
      "responses": [
        200
      ],
      "access": "authenticated",
      "auth": "required",
      "dataClasses": [
        "response.200.diagnosis:health",
        "response.200.email:pii"
      ],
      "errors": [],
      "unshaped": [],
      "rateLimited": false,
      "schemas": {
        "response.200": {
          "fields": [
            "[].diagnosis",
            "[].email",
            "[].id",
            "[].name"
          ],
          "required": [
            "[].diagnosis",
            "[].email",
            "[].id",
            "[].name"
          ],
          "enums": {}
        }
      }
    },
    {
      "method": "GET",
      "path": "/patients/:id",
      "request": {
        "body": false,
        "query": false,
        "params": true,
        "headers": false
      },
      "responses": [
        200
      ],
      "access": "owner",
      "auth": "required",
      "dataClasses": [
        "response.200.diagnosis:health",
        "response.200.email:pii"
      ],
      "errors": [],
      "unshaped": [],
      "rateLimited": false,
      "schemas": {
        "params": {
          "fields": [
            "id"
          ],
          "required": [
            "id"
          ],
          "enums": {}
        },
        "response.200": {
          "fields": [
            "diagnosis",
            "email",
            "id",
            "name"
          ],
          "required": [
            "diagnosis",
            "email",
            "id",
            "name"
          ],
          "enums": {}
        }
      }
    },
    {
      "method": "GET",
      "path": "/patients/:id/chart",
      "request": {
        "body": false,
        "query": false,
        "params": true,
        "headers": false
      },
      "responses": [
        200
      ],
      "access": "owner",
      "auth": "required",
      "dataClasses": [
        "response.200.diagnosis:health",
        "response.200.email:pii"
      ],
      "errors": [],
      "unshaped": [],
      "rateLimited": false,
      "schemas": {
        "params": {
          "fields": [
            "id"
          ],
          "required": [
            "id"
          ],
          "enums": {}
        },
        "response.200": {
          "fields": [
            "diagnosis",
            "email",
            "id",
            "name"
          ],
          "required": [
            "diagnosis",
            "email",
            "id",
            "name"
          ],
          "enums": {}
        }
      }
    }
  ]
}
`,
  },
};

/**
 * Complete example apps (`examples/<name>` in the repository), scaffolded with `--example`.
 * Orthogonal to `--template`: an example implies the Node.js runtime (the only runtime of
 * this round), so `--template` may only be omitted or `node`.
 */
export const EXAMPLES = ['minimal', 'webhooks', 'realtime', 'mcp-server'] as const;

export type ExampleName = (typeof EXAMPLES)[number];

export function isExample(value: string): value is ExampleName {
  return (EXAMPLES as readonly string[]).includes(value);
}

interface ExampleSpec {
  readonly description: string;
  /** Module the `tupik` CLI loads for audit/contract (webhooks builds its app in `test/support.ts`). */
  readonly auditModule: string;
  readonly dependencies: Readonly<Record<string, string>>;
  readonly devDependencies: Readonly<Record<string, string>>;
}

const EXAMPLE_SPECS: Readonly<Record<ExampleName, ExampleSpec>> = {
  minimal: {
    description: 'Smallest useful Tupik API on Node.js: public routes, one authenticated route, typed errors.',
    auditModule: './src/app.ts',
    dependencies: { '@tupik/core': TUPIK_RANGE, '@tupik/node': TUPIK_RANGE, '@tupik/schema': TUPIK_RANGE },
    devDependencies: {},
  },
  webhooks: {
    description: 'Signed GitHub and Stripe webhooks with delivery dedup, and an Idempotency-Key API route.',
    auditModule: './test/support.ts',
    dependencies: { '@tupik/core': TUPIK_RANGE, '@tupik/env': TUPIK_RANGE, '@tupik/middleware': TUPIK_RANGE, '@tupik/node': TUPIK_RANGE, '@tupik/schema': TUPIK_RANGE },
    devDependencies: {},
  },
  realtime: {
    description: 'Server-Sent Events with Last-Event-ID resume and native WebSocket on Node.js, consumed by the reconnecting Tupik client.',
    auditModule: './src/app.ts',
    // zod stays for the one schema that trims its value (the builders never transform).
    dependencies: { '@tupik/core': TUPIK_RANGE, '@tupik/middleware': TUPIK_RANGE, '@tupik/node': TUPIK_RANGE, '@tupik/schema': TUPIK_RANGE, zod: '^4.6.7' },
    devDependencies: { '@tupik/client': TUPIK_RANGE },
  },
  'mcp-server': {
    description: 'MCP server from the route contract: tagged routes become tools, access applies and health data never reaches the model.',
    auditModule: './src/app.ts',
    dependencies: { '@tupik/core': TUPIK_RANGE, '@tupik/mcp': TUPIK_RANGE, '@tupik/node': TUPIK_RANGE, '@tupik/schema': TUPIK_RANGE },
    devDependencies: {},
  },
};

function examplePackageJson(name: string, spec: ExampleSpec): string {
  const cli = `tsx ${TUPIK_BIN}`;
  const contract = `${cli} contract check ${spec.auditModule} --baseline contract/baseline.json --fail-on-breaking --fail-on-weakening`;
  return json({
    name,
    version: '0.0.0',
    private: true,
    type: 'module',
    description: spec.description,
    scripts: {
      dev: 'tsx watch src/server.ts',
      start: 'tsx src/server.ts',
      typecheck: 'tsc --noEmit',
      test: 'vitest run',
      audit: `${cli} audit ${spec.auditModule}`,
      routes: `${cli} routes ${spec.auditModule}`,
      request: `${cli} request ${spec.auditModule}`,
      contract,
      fuzz: `tsx node_modules/@tupik/testing/bin/tupik-fuzz.mjs ${spec.auditModule} --seed 1`,
      lint: 'tupik-lint .',
      // Manager-agnostic: bare binaries from node_modules/.bin, no package-manager `run`.
      check: `tsc --noEmit && vitest run && ${cli} audit ${spec.auditModule} && ${contract}`,
    },
    engines: { node: '>=22.12' },
    dependencies: { ...spec.dependencies },
    devDependencies: {
      '@types/node': '^22.0.0',
      '@tupik/lint': TUPIK_RANGE,
      '@tupik/openapi': TUPIK_RANGE,
      '@tupik/testing': TUPIK_RANGE,
      ...spec.devDependencies,
      tsx: '^4.23.15',
      typescript: '^5.6.0',
      vitest: '^5.1.2',
    },
  });
}

function exampleTsconfig(): string {
  return json({
    compilerOptions: {
      target: 'ES2022',
      module: 'NodeNext',
      moduleResolution: 'NodeNext',
      lib: ['ES2023', 'DOM', 'DOM.Iterable'],
      types: ['node'],
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      noImplicitOverride: true,
      skipLibCheck: true,
      rootDir: '.',
    },
    include: ['src', 'test'],
  });
}

function exampleReadme(name: string, example: ExampleName, spec: ExampleSpec): string {
  return `# ${name}

${spec.description}

A complete Tupik app on Node.js, scaffolded from the \`create-tupik --example ${example}\` example
(the \`examples/${example}\` folder of the Tupik repository).

\`\`\`sh
npm install
npm run dev
\`\`\`

Routes live in \`src/app.ts\`; \`src/server.ts\` serves the app on Node.js and \`test/\` exercises it
through \`@tupik/testing\` (no socket). Every route declares \`access\`.

\`npm run check\` runs the typecheck, the tests, \`tupik audit\` and the contract check against
\`contract/baseline.json\`. Rules for coding agents: \`AGENTS.md\`.
`;
}

/** Build every file of an `--example` app in memory; writing is the CLI's job. */
export function renderExample(example: ExampleName, name: string): FileMap {
  const spec = EXAMPLE_SPECS[example];
  return {
    ...EXAMPLE_FILES[example],
    'package.json': examplePackageJson(name, spec),
    'tsconfig.json': exampleTsconfig(),
    'README.md': exampleReadme(name, example, spec),
    '.gitignore': GITIGNORE,
    ...agentFiles(name, 'Node.js', undefined, 'src/server.ts', false),
  };
}

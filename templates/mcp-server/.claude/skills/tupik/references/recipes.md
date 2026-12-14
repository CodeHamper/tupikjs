# Recipes

Each recipe is a complete module that compiles. Storage is an in-memory `Map` so the access logic stays
visible; swap it for your database and keep the filters.

## CRUD with owner

```ts compile
import { classify, createApp, createModule, defineErrors } from '@tupik/core';
import { rateLimit } from '@tupik/middleware';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

interface TaskRow { id: string; ownerId: string; title: string; notes: string; done: boolean }
const tasks = new Map<string, TaskRow>();

const Task = classify(s.object({ id: s.string(), title: s.string(), notes: s.string(), done: s.boolean() }), { notes: 'pii' });
const title = s.string({ min: 1, max: 200 });
const notes = s.string({ max: 5_000 });
const TaskInput = s.object({ title, notes: notes.default(''), done: s.boolean().default(false) });
const TaskPatch = s.object({ title: title.optional(), notes: notes.optional(), done: s.boolean().optional() });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TaskParams = s.object({ id: s.string({ max: 36, pattern: UUID }) });
const ListQuery = s.object({ done: s.enum(['true', 'false']).optional() });
const Errors = defineErrors({ TASK_NOT_FOUND: { status: 404, title: 'Task not found' } });

const ownerOf = (id: string): string | undefined => tasks.get(id)?.ownerId;

const taskModule = createModule('/tasks')
  // Before the routes: middleware covers only the routes declared after it.
  .use(rateLimit({ windowMs: 60_000, limit: 120, trust: 'cloudflare' }))
  .get('/', {
    access: 'authenticated',
    schema: { query: ListQuery, response: { 200: s.array(Task) } },
    handler: (ctx) =>
      [...tasks.values()].filter(
        (task) => task.ownerId === ctx.principal.id && (ctx.query.done === undefined || String(task.done) === ctx.query.done),
      ),
  })
  .post('/', {
    access: 'authenticated',
    schema: { body: TaskInput, response: { 201: Task } },
    handler: (ctx) => {
      const task: TaskRow = { id: crypto.randomUUID(), ownerId: ctx.principal.id, ...ctx.body };
      tasks.set(task.id, task);
      return ctx.status(201).json(task);
    },
  })
  // Every route below needs the owner of :id.
  .access({ owner: (ctx) => ownerOf(String(ctx.params['id'])) })
  .get('/:id', { schema: { params: TaskParams, response: { 200: Task } }, handler: (ctx) => tasks.get(ctx.params.id) })
  .patch('/:id', {
    schema: { params: TaskParams, body: TaskPatch, response: { 200: Task } },
    errors: [Errors.TASK_NOT_FOUND],
    handler: (ctx) => {
      const task = tasks.get(ctx.params.id);
      if (task === undefined) return ctx.fail('TASK_NOT_FOUND');
      Object.assign(task, ctx.body);
      return task;
    },
  })
  .delete('/:id', {
    schema: { params: TaskParams },
    handler: (ctx) => {
      tasks.delete(ctx.params.id);
      return new Response(null, { status: 204 });
    },
  });

export const app = createApp({
  authenticate: (): User | null => null, // see "Session and CSRF"
}).register(taskModule);
```

## Session and CSRF

Cookie sessions for a browser app on the same site. The store keeps only `sha256(sessionId)`; the cookie is
`__Host-tupik_session` (Secure, HttpOnly, SameSite=Lax). `csrf` binds its token to the session and checks
`Origin`. Any `GET` sets the token cookie; the browser code sends its value back in the `x-csrf-token` header
on every write, sign-in included.

```ts compile
import { createApp, createModule, defineErrors } from '@tupik/core';
import { defineEnv, secret } from '@tupik/env';
import { csrf, MemorySessionStore, rateLimit, session } from '@tupik/middleware';
import { hashPassword, needsRehash, verifyPassword } from '@tupik/password';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

const env = defineEnv({ CSRF_SECRET: secret({ minLength: 32 }) }).parse();

interface Account { id: string; email: string; passwordHash: string }
const accounts = new Map<string, Account>();
// Verified when the e-mail is unknown, so both paths cost the same time.
const DUMMY_HASH = await hashPassword(crypto.randomUUID());

const sessions = session<{ signedInAt: number }>({ store: new MemorySessionStore() }); // D1SessionStore / KVSessionStore in production
const Errors = defineErrors({ INVALID_CREDENTIALS: { status: 401, title: 'Invalid e-mail or password' } });
const Credentials = s.object({ email: s.string({ format: 'email', max: 254 }), password: s.string({ min: 12, max: 256 }) });

const auth = createModule('/auth')
  .use(rateLimit({ windowMs: 15 * 60_000, limit: 10, trust: 'cloudflare' }))
  .post('/sign-in', {
    access: 'public',
    schema: { body: Credentials },
    errors: [Errors.INVALID_CREDENTIALS],
    handler: async (ctx) => {
      const account = accounts.get(ctx.body.email);
      const valid = await verifyPassword(account?.passwordHash ?? DUMMY_HASH, ctx.body.password);
      if (account === undefined || !valid) return ctx.fail('INVALID_CREDENTIALS');
      if (needsRehash(account.passwordHash)) account.passwordHash = await hashPassword(ctx.body.password);
      await sessions.get(ctx).create({ signedInAt: Date.now() }, { userId: account.id }); // fresh id: no fixation
      return { id: account.id };
    },
  })
  // Any GET sets the CSRF cookie; the front end calls this one first.
  .get('/session', { access: { auth: 'optional' }, handler: (ctx) => ({ signedIn: ctx.principal !== null }) })
  .post('/sign-out', {
    access: 'authenticated',
    handler: async (ctx) => {
      await sessions.get(ctx).destroy();
      return new Response(null, { status: 204 });
    },
  });

export const app = createApp({
  authenticate: (ctx) => {
    const userId = sessions.get(ctx).userId;
    return userId === undefined ? null : { id: userId };
  },
})
  .use(sessions)
  .use(csrf({ secret: env.CSRF_SECRET, session: sessions, origins: ['https://app.example.com'] }))
  .register(auth);
```

The token is bound to the session, so it changes at sign-in: call `GET /auth/session` again before the next
write. Call `sessions.get(ctx).rotate()` after a privilege change and `revokeAll()` for "sign out everywhere".
For APIs called with a bearer token (mobile apps, other servers) use `jwt` or `apiKey` instead; CSRF is a
cookie problem.

## Multi-tenant

`tenant()` reads the workspace id from a header, a subdomain or a function and calls the mandatory `verify`
before anything else runs; a forged `x-workspace-id` never reaches a handler. The handler still filters every
query by the tenant id.

```ts compile
import { createApp, createModule, defineErrors } from '@tupik/core';
import { MemorySessionStore, session, tenant } from '@tupik/middleware';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

interface Workspace { id: string; role: 'owner' | 'member' }
interface Project { id: string; workspaceId: string; name: string }
const memberships = new Map<string, Map<string, Workspace['role']>>(); // workspaceId -> userId -> role
const projects = new Map<string, Project>();

const sessions = session<{ signedInAt: number }>({ store: new MemorySessionStore() });
const workspaces = tenant<Workspace>({
  from: 'header', // x-workspace-id
  verify: (ctx, workspaceId) => {
    const userId = sessions.get(ctx).userId;
    const role = userId === undefined ? undefined : memberships.get(workspaceId)?.get(userId);
    return role === undefined ? false : { id: workspaceId, role }; // false answers 403 TENANT_FORBIDDEN
  },
});
const Errors = defineErrors({ PROJECT_NOT_FOUND: { status: 404, title: 'Project not found' } });

const projectModule = createModule('/projects')
  .use(workspaces)
  .get('/', {
    access: 'authenticated',
    handler: (ctx) => [...projects.values()].filter((project) => project.workspaceId === workspaces.get(ctx)?.id),
  })
  .get('/:id', {
    access: 'authenticated',
    schema: { params: s.object({ id: s.string({ max: 64 }) }) },
    errors: [Errors.PROJECT_NOT_FOUND],
    handler: (ctx) => {
      const project = projects.get(ctx.params.id);
      // Same answer for "missing" and "other workspace".
      if (project === undefined || project.workspaceId !== workspaces.get(ctx)?.id) return ctx.fail('PROJECT_NOT_FOUND');
      return project;
    },
  })
  .delete('/:id', {
    access: (ctx) => workspaces.get(ctx)?.role === 'owner',
    schema: { params: s.object({ id: s.string({ max: 64 }) }) },
    handler: (ctx) => {
      const project = projects.get(ctx.params.id);
      if (project?.workspaceId === workspaces.get(ctx)?.id) projects.delete(ctx.params.id);
      return new Response(null, { status: 204 });
    },
  });

export const app = createApp({
  authenticate: (ctx) => {
    const userId = sessions.get(ctx).userId;
    return userId === undefined ? null : { id: userId };
  },
})
  .use(sessions)
  .register(projectModule);
```

## Webhook and idempotency

`webhookSignature` checks the provider signature in constant time over the raw body, enforces the timestamp
window and drops repeated deliveries (with `store`). The route is `'public'` because the signature is the
credential. `idempotency` makes client retries of a `POST` safe: the first response is replayed for the same
`Idempotency-Key`, a different body with the same key gets 422.

```ts compile
import { createApp, createModule } from '@tupik/core';
import { defineEnv, secret } from '@tupik/env';
import { idempotency, MemoryTtlStore, rateLimit, webhookSignature } from '@tupik/middleware';
import * as s from '@tupik/schema/builders';
import { z } from 'zod';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

const env = defineEnv({ STRIPE_WEBHOOK_SECRET: secret({ minLength: 16 }) }).parse();
// zod stays for `data`: an open payload (values of any type) is outside the builders.
const StripeEvent = s.object({ id: s.string({ max: 255 }), type: s.string({ max: 255 }), data: z.object({ object: z.record(z.string(), z.unknown()) }) });

const webhooks = createModule('/webhooks')
  .use(rateLimit({ windowMs: 60_000, limit: 600, trust: 'cloudflare' }))
  .use(webhookSignature({ preset: 'stripe', secret: env.STRIPE_WEBHOOK_SECRET, store: new MemoryTtlStore() })) // D1TtlStore in production
  .post('/stripe', {
    access: 'public', // the signature is the credential
    schema: { body: StripeEvent },
    handler: (ctx) => ({ received: ctx.body.type }),
  });

const userIdOf = (request: Request): string | undefined => request.headers.get('authorization')?.replace(/^Bearer /, '');

const payments = createModule('/payments')
  .use(rateLimit({ windowMs: 60_000, limit: 30, trust: 'cloudflare' }))
  .use(idempotency({ store: new MemoryTtlStore(), principal: (ctx) => userIdOf(ctx.req), required: true }))
  .post('/', {
    access: 'authenticated',
    schema: { body: s.object({ amountCents: s.number({ int: true, min: 1, max: 10_000_000 }) }) },
    handler: (ctx) => ctx.status(201).json({ charged: ctx.body.amountCents, by: ctx.principal.id }),
  });

export const app = createApp({
  authenticate: (ctx) => {
    const id = userIdOf(ctx.req);
    return id === undefined ? null : { id };
  },
}).register(webhooks, payments);
```

`userIdOf` stands in for your real token check; never use a raw header as identity in production.

## Cloudflare Workers and D1

Declare the bindings and secrets with `@tupik/env`; `withEnv` validates them once per isolate and refuses to
serve with a broken configuration. Handlers read the bindings with `getEnv`. Always bind parameters (`?`),
never interpolate.

```ts compile
import { createApp, createModule } from '@tupik/core';
import type { ExecutionContextLike } from '@tupik/core';
import { getEnv } from '@tupik/edge';
import { binding, defineEnv, secret, withEnv } from '@tupik/env';
import type { InferEnv } from '@tupik/env';
import * as s from '@tupik/schema/builders';

// In a Worker, use D1Database from @cloudflare/workers-types instead of this slice.
interface D1Database {
  prepare(query: string): { bind(...values: unknown[]): { first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }> } };
  batch(statements: unknown[]): Promise<unknown>;
}

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

const env = defineEnv({ DB: binding.d1<D1Database>(), SESSION_SECRET: secret({ minLength: 32 }) });
type Env = InferEnv<typeof env>;
const db = (ctx: Parameters<typeof getEnv>[0]): D1Database => getEnv<Env>(ctx).DB;

interface NoteRow { id: string; title: string }

const notes = createModule('/notes')
  .get('/', {
    access: 'authenticated',
    handler: async (ctx) =>
      (await db(ctx).prepare('SELECT id, title FROM notes WHERE owner_id = ?').bind(ctx.principal.id).all<NoteRow>()).results,
  })
  .get('/:id', {
    access: {
      owner: async (ctx) =>
        (await db(ctx).prepare('SELECT owner_id FROM notes WHERE id = ?').bind(ctx.params.id).first<{ owner_id: string }>())?.owner_id,
    },
    schema: { params: s.object({ id: s.string({ max: 64 }) }) },
    handler: async (ctx) => (await db(ctx).prepare('SELECT id, title FROM notes WHERE id = ?').bind(ctx.params.id).first<NoteRow>()) ?? undefined,
  });

const app = createApp({ authenticate: (): User | null => null }).register(notes);

export default {
  fetch: withEnv(env, (request, vars, ctx: ExecutionContextLike) => app.fetch(request, vars, ctx)),
};
```

Select the columns you return (`no-raw-row-response` flags `SELECT *`). For sessions on D1 use
`new D1SessionStore({ database: (env) => (env as Env).DB })` and run `D1SessionStore.schema()` as a migration.
`@tupik/password` on Workers: import from `@tupik/password/workers`; the `owasp` profile needs the paid plan's
CPU budget, `light` fits the free plan (see the package README).

## OpenAPI and typed client

```ts compile
import { createTypedClient } from '@tupik/client';
import { classify, createApp, createModule, defineErrors } from '@tupik/core';
import { generateOpenApiDocument } from '@tupik/openapi';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

// The builders carry their JSON Schema: the engine and the generator need no `schemaConverter`. With a library
// that does not expose one, pass the same converter to `createApp` and to `generateOpenApiDocument`.
const Note = classify(s.object({ id: s.string(), title: s.string() }), {});
const Errors = defineErrors({ NOTE_ARCHIVED: { status: 410, title: 'The note is archived' } });

const notes = createModule('/notes').get('/:id', {
  access: { owner: () => 'u1' },
  schema: { params: s.object({ id: s.string({ max: 64 }) }), response: { 200: Note } },
  errors: [Errors.NOTE_ARCHIVED],
  handler: (ctx) => ({ id: ctx.params.id, title: 'Hello' }),
});

export const app = createApp({ authenticate: (): User | null => null }).register(notes);

// Served by a public route or written at build time: security, x-access, x-data-class and problems per route.
export const openapi = generateOpenApiDocument(app, {
  info: { title: 'Notes API', version: '1.0.0' },
  securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: '__Host-tupik_session' } },
});

// In the front end: no code generation, types come from `typeof app`.
const client = createTypedClient<typeof app>({ baseUrl: 'https://api.example.com', credentials: 'include', timeout: 10_000 });
const result = await client.get('/notes/:id', { params: { id: 'n1' } });
if (result.ok) console.log(result.data.title);
else if (result.kind === 'problem') console.log(result.error.code); // 'NOTE_ARCHIVED' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND'
```

Import the app type only (`import type { app }`) in browser code so no server code ships to the client.

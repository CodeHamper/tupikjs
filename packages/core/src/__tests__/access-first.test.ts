import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import type { AppOptions } from '../app.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

/** Accepts `{ n: number }`; anything else is refused with 400. */
const numberBody: StandardSchemaV1<unknown, { n: number }> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) => {
      const n = (value as { n?: unknown } | undefined)?.n;
      return typeof n === 'number' ? { value: { n } } : { issues: [{ message: 'n must be a number', path: ['n'] }] };
    },
  },
};

const USERS: Record<string, { id: string }> = { 'Bearer ana': { id: 'ana' } };

/**
 * A body of three chunks that counts what the engine pulls from it (no read-ahead: `highWaterMark` 0). The engine
 * clones the body before the middleware, and a clone reads one chunk ahead into its buffer: that is the most it may pull.
 */
function trackedBody(pulls: { count: number }): ReadableStream<Uint8Array> {
  const chunks = ['{"n"', ':', '"x"}'];
  return new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        pulls.count += 1;
        const chunk = chunks.shift();
        if (chunk === undefined) controller.close();
        else controller.enqueue(new TextEncoder().encode(chunk));
      },
    },
    { highWaterMark: 0 },
  );
}

function post(path: string, init: { auth?: string; body?: string; stream?: ReadableStream<Uint8Array> } = {}): Request {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (init.auth !== undefined) headers['authorization'] = init.auth;
  // `duplex` is required by Node for stream bodies.
  const request: RequestInit & { duplex: 'half' } = {
    method: 'POST',
    headers,
    body: init.stream ?? init.body ?? '{"n":"x"}',
    duplex: 'half',
  };
  return new Request('http://api.test' + path, request);
}

function build(options: AppOptions = {}) {
  const authenticate = vi.fn((ctx: { req: Request }) => USERS[ctx.req.headers.get('authorization') ?? ''] ?? null);
  const module = createModule('/r')
    .access('authenticated')
    .post('/body', { schema: { body: numberBody }, handler: (ctx) => ({ n: ctx.body.n }) })
    .post('/owned/:id', {
      access: { owner: (ctx) => (ctx.params as { id?: string }).id, ownerMismatch: 404 },
      schema: { body: numberBody },
      handler: () => ({ ok: true }),
    })
    .post('/checked', {
      access: { check: (ctx) => ctx.body.n === 1 },
      schema: { body: numberBody },
      handler: () => ({ ok: true }),
    })
    .post('/optional', {
      access: { auth: 'optional', check: (ctx) => ctx.principal !== null && ctx.body.n === 1 },
      schema: { body: numberBody },
      handler: () => ({ ok: true }),
    });
  const app = createApp({ authenticate, ...options }).register(module);
  return { app, authenticate };
}

describe('createApp({ accessFirst })', () => {
  it('answers an anonymous request with an invalid body 401, not 400', async () => {
    const { app } = build({ accessFirst: true });
    const response = await app.fetch(post('/r/body'));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('keeps 400 for the same request when the default order is used', async () => {
    const { app } = build();
    expect((await app.fetch(post('/r/body'))).status).toBe(400);
  });

  it('does not read the body of an anonymous request beyond the clone read-ahead', async () => {
    const pulls = { count: 0 };
    const { app } = build({ accessFirst: true });
    const response = await app.fetch(post('/r/body', { stream: trackedBody(pulls) }));
    expect(response.status).toBe(401);
    expect(pulls.count).toBeLessThanOrEqual(1);
  });

  it('keeps validating the input of a signed-in request', async () => {
    const { app } = build({ accessFirst: true });
    expect((await app.fetch(post('/r/body', { auth: 'Bearer ana' }))).status).toBe(400);
    expect((await app.fetch(post('/r/body', { auth: 'Bearer ana', body: '{"n":1}' }))).status).toBe(200);
  });

  it('runs authenticate once per request, and the guard reuses its result', async () => {
    const { app, authenticate } = build({ accessFirst: true });
    await app.fetch(post('/r/checked', { auth: 'Bearer ana', body: '{"n":1}' }));
    expect(authenticate).toHaveBeenCalledTimes(1);
  });

  it('keeps check after validation: a signed-in request with an invalid body is 400, not 403', async () => {
    const { app } = build({ accessFirst: true });
    expect((await app.fetch(post('/r/checked', { auth: 'Bearer ana' }))).status).toBe(400);
    expect((await app.fetch(post('/r/checked', { auth: 'Bearer ana', body: '{"n":2}' }))).status).toBe(403);
  });

  it('keeps owner after validation: a signed-in request with an invalid body is 400', async () => {
    const { app } = build({ accessFirst: true });
    expect((await app.fetch(post('/r/owned/ana', { auth: 'Bearer ana' }))).status).toBe(400);
  });

  // Every rule that needs a principal is planned as `auth: 'required'`, even without an explicit `auth`, so none of
  // them parses or validates the body of an anonymous request before refusing it.
  it.each([
    ['a policy function', (ctx: { body: { n: number } }) => ctx.body.n === 1],
    ['an object rule with check', { check: (ctx: { body: { n: number } }) => ctx.body.n === 1 }],
    ['an object rule with owner', { owner: (): string => 'ana' }],
    ['an object rule with check and owner', { check: (): boolean => true, owner: (): string => 'ana' }],
  ] as const)('refuses an anonymous request to a route with %s 401, before validating the body', async (_name, access) => {
    const validate = vi.fn(numberBody['~standard'].validate);
    const body: StandardSchemaV1<unknown, { n: number }> = { '~standard': { ...numberBody['~standard'], validate } };
    const module = createModule('/r').post('/x', { access, schema: { body }, handler: () => ({ ok: true }) });
    const app = createApp({ accessFirst: true, authenticate: (ctx) => USERS[ctx.req.headers.get('authorization') ?? ''] ?? null }).register(module);
    const response = await app.fetch(post('/r/x', { body: '{"n":' }));
    expect(response.status).toBe(401);
    expect(validate).not.toHaveBeenCalled();
    expect((await app.fetch(post('/r/x', { auth: 'Bearer ana', body: '{"n":"x"}' }))).status).toBe(400);
    expect(validate).toHaveBeenCalledTimes(1);
  });

  it('leaves an optional-auth route on the default order: anonymous invalid body is 400', async () => {
    const { app } = build({ accessFirst: true });
    expect((await app.fetch(post('/r/optional'))).status).toBe(400);
  });

  it('refuses an anonymous request with a malformed path parameter 401 too', async () => {
    const module = createModule('/r').access('authenticated').get('/item/:id', { handler: () => ({ ok: true }) });
    const app = createApp({ accessFirst: true, authenticate: () => null }).register(module);
    expect((await app.fetch(new Request('http://api.test/r/item/%E0%A4%A'))).status).toBe(401);
  });

  it('answers the 401 through onRefusal, with the standard error shape', async () => {
    const onRefusal = vi.fn((error: { status: number; code?: string }) =>
      Response.json({ error: error.code, status: error.status }, { status: error.status }),
    );
    const { app } = build({ accessFirst: true, onRefusal });
    const response = await app.fetch(post('/r/body'));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'UNAUTHORIZED', status: 401 });
    expect(onRefusal).toHaveBeenCalledTimes(1);
  });

  it('lets app middleware see the 401 after await next()', async () => {
    const seen: number[] = [];
    const module = createModule('/r').access('authenticated').post('/body', { schema: { body: numberBody }, handler: () => ({ ok: true }) });
    const app = createApp({ accessFirst: true, authenticate: () => null })
      .use(async (_ctx, next) => {
        const response = await next();
        if (response instanceof Response) seen.push(response.status);
        return response;
      })
      .register(module);
    await app.fetch(post('/r/body'));
    expect(seen).toEqual([401]);
  });

  it('reads the session prepared by app middleware, not by module middleware', async () => {
    const session = (ctx: { rawStore: Map<string, unknown> }, next: () => Promise<Response | void>) => {
      ctx.rawStore.set('user', { id: 'ana' });
      return next();
    };
    const authenticate = (ctx: { rawStore: Map<string, unknown> }) => (ctx.rawStore.get('user') as { id: string } | undefined) ?? null;
    const route = { schema: { body: numberBody }, handler: () => ({ ok: true }) };
    const inApp = createApp({ accessFirst: true, authenticate })
      .use(session)
      .register(createModule('/r').access('authenticated').post('/body', route));
    const inModule = createApp({ accessFirst: true, authenticate }).register(
      createModule('/r').use(session).access('authenticated').post('/body', route),
    );
    expect((await inApp.fetch(post('/r/body', { body: '{"n":1}' }))).status).toBe(200);
    expect((await inModule.fetch(post('/r/body', { body: '{"n":1}' }))).status).toBe(401);
  });

  it('runs no module middleware for an anonymous request refused before validation', async () => {
    const moduleMiddleware = vi.fn((_ctx: unknown, next: () => Promise<Response | void>) => next());
    const module = createModule('/r')
      .use(moduleMiddleware)
      .access('authenticated')
      .post('/body', { schema: { body: numberBody }, handler: () => ({ ok: true }) });
    const app = createApp({ accessFirst: true, authenticate: () => null }).register(module);
    expect((await app.fetch(post('/r/body'))).status).toBe(401);
    expect(moduleMiddleware).not.toHaveBeenCalled();
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import type { AppOptions } from '../app.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

/** Fails when `field` is not a number. */
function numeric(field: string): StandardSchemaV1<unknown, Record<string, number>> {
  return {
    '~standard': {
      version: 1,
      vendor: 'test',
      validate: (value) => {
        const found = Number((value as Record<string, unknown> | undefined)?.[field]);
        return Number.isNaN(found) ? { issues: [{ message: 'not a number', path: [field] }] } : { value: { [field]: found } };
      },
    },
  };
}

const LIMIT = 5;

function build(options: AppOptions = {}) {
  const log: (number | string)[] = [];
  const order: string[] = [];
  let count = 0;
  const module = createModule('/r')
    .use(async (_ctx, next) => {
      order.push('module middleware');
      return next();
    })
    .get('/query', { access: 'public', schema: { query: numeric('n') }, handler: (ctx) => ({ n: ctx.query['n'] }) })
    .get('/param/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params['id'] ?? '' }) })
    .post('/body', { access: 'public', schema: { body: numeric('n') }, handler: (ctx) => ({ n: ctx.body['n'] }) })
    .post('/raw', { access: 'public', handler: async (ctx) => ({ text: await ctx.req.text(), body: ctx.body as object }) });
  const app = createApp({ bodyLimit: 64, ...options })
    // CORS, access log and rate limit, reduced to what each one needs from the pipeline.
    .use(async (ctx, next) => {
      ctx.header('access-control-allow-origin', '*');
      return next();
    })
    .use(async (_ctx, next) => {
      try {
        const response = await next();
        log.push(response instanceof Response ? response.status : 'none');
        return response;
      } catch (error) {
        log.push((error as { status?: number }).status ?? 500);
        throw error;
      }
    })
    .use(async (_ctx, next) => {
      count += 1;
      order.push('app middleware');
      return count > LIMIT ? new Response('slow down', { status: 429 }) : next();
    })
    .preHandler(() => void order.push('preHandler'))
    .register(module);
  return { app, log, order, count: () => count };
}

const post = (path: string, body: BodyInit, type = 'application/json'): Request =>
  new Request('http://localhost' + path, { method: 'POST', body, headers: { 'content-type': type } });

/** Requests the engine refuses before the handler, with the status each one gets. */
const REFUSED: [string, () => Request, number][] = [
  ['query schema', () => new Request('http://localhost/r/query?n=x'), 400],
  ['body schema', () => post('/r/body', '{"n":"x"}'), 400],
  ['invalid JSON', () => post('/r/body', '{'), 400],
  ['media type', () => post('/r/body', 'n=1', 'text/plain'), 415],
  ['body limit', () => post('/r/body', JSON.stringify({ n: 1, pad: 'x'.repeat(100) })), 413],
  ['malformed parameter', () => new Request('http://localhost/r/param/%E0%A4%A'), 400],
];

describe('createApp({ middlewareFirst })', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(REFUSED)('off (default): %s is refused with no middleware run', async (_label, request, status) => {
    const { app, log, count } = build();
    const response = await app.fetch(request());
    expect(response.status).toBe(status);
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    expect(log).toEqual([]);
    expect(count()).toBe(0);
  });

  it.each(REFUSED)('on: %s is refused with CORS, a log line and a rate-limit hit', async (_label, request, status) => {
    const { app, log, count } = build({ middlewareFirst: true });
    const response = await app.fetch(request());
    expect(response.status).toBe(status);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(log).toEqual([status]);
    expect(count()).toBe(1);
  });

  it('on: the limiter answers a flood of invalid requests', async () => {
    const { app } = build({ middlewareFirst: true });
    const statuses: number[] = [];
    for (let index = 0; index < LIMIT + 1; index += 1) statuses.push((await app.fetch(post('/r/body', '{'))).status);
    expect(statuses).toEqual([400, 400, 400, 400, 400, 429]);
  });

  it('runs app middleware, validation, preHandler and module middleware in that order', async () => {
    const on = build({ middlewareFirst: true });
    expect(await (await on.app.fetch(post('/r/body', '{"n":"7"}'))).json()).toEqual({ n: 7 });
    expect(on.order).toEqual(['app middleware', 'preHandler', 'module middleware']);
    const off = build();
    expect(await (await off.app.fetch(post('/r/body', '{"n":"7"}'))).json()).toEqual({ n: 7 });
    expect(off.order).toEqual(['preHandler', 'app middleware', 'module middleware']);
  });

  it('on: a middleware may read the raw body and the engine still parses it', async () => {
    const { app } = build({ middlewareFirst: true });
    const seen: string[] = [];
    app.use(async (ctx, next) => {
      seen.push(await ctx.req.text());
      return next();
    });
    expect(await (await app.fetch(post('/r/body', '{"n":3}'))).json()).toEqual({ n: 3 });
    expect(seen).toEqual(['{"n":3}']);
  });

  it('on: a handler still reads ctx.req and ctx.body', async () => {
    const { app } = build({ middlewareFirst: true });
    expect(await (await app.fetch(post('/r/raw', '{"a":1}'))).json()).toEqual({ text: '{"a":1}', body: { a: 1 } });
  });

  it('on: works without middleware, for unmatched routes and with an onRequest hook that answers', async () => {
    const plain = createApp({ middlewareFirst: true }).register(
      createModule().get('/', { access: 'public', schema: { query: numeric('n') }, handler: () => ({ ok: true }) }),
    );
    expect((await plain.fetch(new Request('http://localhost/?n=1'))).status).toBe(200);
    expect((await plain.fetch(new Request('http://localhost/'))).status).toBe(400);

    const { app, log } = build({ middlewareFirst: true });
    expect((await app.fetch(new Request('http://localhost/none'))).status).toBe(404);
    expect((await app.fetch(new Request('http://localhost/r/body'))).status).toBe(405);
    expect(log).toEqual([404, 405]);
    app.onRequest(() => new Response('closed', { status: 503 }));
    expect((await app.fetch(new Request('http://localhost/none'))).status).toBe(503);
    expect(log).toHaveLength(2);
  });
});

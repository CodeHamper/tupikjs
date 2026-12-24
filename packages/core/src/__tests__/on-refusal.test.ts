import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import type { AppOptions } from '../app.js';
import { defineErrors } from '../catalog.js';
import { HttpError } from '../errors.js';
import { createModule } from '../module.js';
import type { MiddlewareHandler, StandardSchemaV1 } from '../types.js';

// Validation and `access` refuse a request before its handler; `onRefusal` gives those answers the format of the app.

const refuse: StandardSchemaV1 = {
  '~standard': { version: 1, vendor: 'test', validate: () => ({ issues: [{ message: 'nope', path: ['a'] }] }) },
};
const refuseLater: StandardSchemaV1 = {
  '~standard': { version: 1, vendor: 'test', validate: async () => ({ issues: [{ message: 'nope', path: ['a'] }] }) },
};
const catalog = defineErrors({ NOT_VERIFIED: { status: 403, title: 'E-mail not verified' } });

const handler = vi.fn(() => ({ secret: 'data' }));

function build(options: AppOptions = {}, middleware: MiddlewareHandler<Record<string, unknown>>[] = []) {
  const module = createModule();
  for (const each of middleware) module.use(each);
  return createApp({
    authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'me' ? { id: 'me' } : null),
    ...options,
  }).register(
    module
      .get('/private', { access: 'authenticated', handler })
      .get('/policy', { access: () => false, handler })
      .get('/answered', { access: () => new Response('mine', { status: 402 }), handler })
      .get('/missing', { access: { owner: () => undefined }, handler })
      .get('/owned', { access: { owner: () => 'someone else' }, handler })
      .get('/owned-403', { access: { owner: () => 'someone else', ownerMismatch: 403 }, handler })
      .get('/query', { access: 'public', schema: { query: refuse }, handler })
      .get('/query-async', { access: 'public', schema: { query: refuseLater }, handler })
      .post('/body', { access: 'public', schema: { body: refuse }, handler })
      .get('/fail', { access: 'public', errors: [catalog.NOT_VERIFIED], handler: (ctx) => ctx.fail('NOT_VERIFIED') })
      .get('/teapot', {
        access: 'public',
        handler: () => {
          throw new HttpError('Short and stout', { status: 418, code: 'TEAPOT' });
        },
      })
      .get('/bug', {
        access: 'public',
        handler: () => {
          throw new Error('boom');
        },
      }),
  );
}

const get = (path: string, authorization = 'me'): Request =>
  new Request('http://localhost' + path, { headers: { authorization } });
const post = (body: string): Request =>
  new Request('http://localhost/body', { method: 'POST', body, headers: { 'content-type': 'application/json' } });

/** The translator an app with its own error format writes. */
const translate = (error: HttpError): Response =>
  Response.json({ code: error.code, message: error.message, details: error.details }, { status: error.status });

const REFUSALS: [name: string, request: () => Request, status: number, code: string, message: string, pointer?: string][] = [
  ['no principal', () => get('/private', 'nobody'), 401, 'UNAUTHORIZED', 'Unauthorized'],
  ['policy', () => get('/policy'), 403, 'FORBIDDEN', 'Forbidden'],
  ['owner mismatch as 403', () => get('/owned-403'), 403, 'FORBIDDEN', 'Forbidden'],
  ['owner mismatch', () => get('/owned'), 404, 'NOT_FOUND', 'Not Found'],
  ['no such record', () => get('/missing'), 404, 'NOT_FOUND', 'Not Found'],
  ['query schema', () => get('/query'), 400, 'VALIDATION_ERROR', 'Validation failed', '/query/a'],
  ['async query schema', () => get('/query-async'), 400, 'VALIDATION_ERROR', 'Validation failed', '/query/a'],
  ['body schema', () => post('{}'), 400, 'VALIDATION_ERROR', 'Validation failed', '/body/a'],
];

/** Records what a logger around the request sees: the status after `await next()`, or `threw`. */
function recorder(seen: (number | string | undefined)[]): MiddlewareHandler<Record<string, unknown>> {
  return async (_ctx, next) => {
    try {
      const response = await next();
      seen.push(response?.status);
      return response;
    } catch (error) {
      seen.push('threw');
      throw error;
    }
  };
}

describe('createApp({ onRefusal })', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    handler.mockClear();
  });

  it.each(REFUSALS)('translates: %s', async (_name, request, status, code, message, pointer) => {
    const response = await build({ onRefusal: translate }).fetch(request());
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(await response.json()).toEqual({
      code,
      message,
      ...(pointer !== undefined && { details: [{ pointer, message: 'nope' }] }),
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it.each(REFUSALS)('keeps the standard problem when it returns nothing: %s', async (_name, request) => {
    const plain = await build().fetch(request());
    const onRefusal = vi.fn(async () => undefined);
    const kept = await build({ onRefusal }).fetch(request());
    expect(onRefusal).toHaveBeenCalledOnce();
    expect(kept.status).toBe(plain.status);
    expect(kept.headers.get('content-type')).toBe('application/problem+json; charset=utf-8');
    expect(await kept.text()).toBe(await plain.text());
    expect(handler).not.toHaveBeenCalled();
  });

  it.each(REFUSALS)('a translator that throws is logged and the request stays refused: %s', async (_name, request, status, code) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const bug = new Error('translator bug');
    const onError = vi.fn(() => new Response('hook', { status: 500 }));
    const app = build({
      onRefusal: () => {
        throw bug;
      },
    }).onError(onError);
    const response = await app.fetch(request());
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ code });
    expect(logged.mock.calls).toEqual([['[tupik] onRefusal threw:', bug]]);
    expect(onError).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it('ignores an answer that is not a Response', async () => {
    const response = await build({ onRefusal: (() => ({ code: 'X' })) as never }).fetch(get('/private', 'nobody'));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('leaves every other answer alone', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onRefusal = vi.fn(translate);
    const app = build({ onRefusal });
    const statuses: number[] = [];
    for (const request of [get('/none'), get('/fail'), get('/teapot'), get('/bug'), get('/answered'), post('{')]) {
      statuses.push((await app.fetch(request)).status);
    }
    expect(statuses).toEqual([404, 403, 418, 500, 402, 400]);
    expect(onRefusal).not.toHaveBeenCalled();
  });

  it.each(REFUSALS)('without it, onError hooks still do not see a refusal: %s', async (_name, request, status) => {
    const onError = vi.fn(() => new Response('oops', { status: 500 }));
    expect((await build().onError(onError).fetch(request())).status).toBe(status);
    expect(onError).not.toHaveBeenCalled();
  });

  it('gives the hook the services and the principal that was refused', async () => {
    const seen: unknown[] = [];
    const app = createApp({
      services: { locale: 'pt' },
      authenticate: () => ({ id: 'me' }),
      onRefusal: (error, ctx) => void seen.push(error instanceof HttpError, ctx.deps.locale, ctx.principal),
    }).register(createModule<{ locale: string }, '/', { id: string }>('/').get('/', { access: () => false, handler }));
    expect((await app.fetch(get('/'))).status).toBe(403);
    expect(seen).toEqual([true, 'pt', { id: 'me' }]);
  });

  describe('middleware around a refusal', () => {
    // A refusal is returned, never thrown: a logger, an audit or a header middleware must see its status.
    const ACCESS = REFUSALS.filter(([, , , code]) => code !== 'VALIDATION_ERROR');

    it.each(ACCESS.flatMap(([name, request, status]) => [undefined, translate].map((hook) => ({ name, request, status, hook }))))(
      'app and module middleware see $status after next() ($name, hook: $hook)',
      async ({ request, status, hook }) => {
        const seen: (number | string | undefined)[] = [];
        const app = build(hook === undefined ? {} : { onRefusal: hook }, [recorder(seen)]).use(recorder(seen));
        expect((await app.fetch(request())).status).toBe(status);
        expect(seen).toEqual([status, status]);
      },
    );

    it.each([undefined, translate])('middlewareFirst: app middleware sees a translated 400 (hook: %s)', async (hook) => {
      const seen: (number | string | undefined)[] = [];
      const app = build({ middlewareFirst: true, ...(hook !== undefined && { onRefusal: hook }) }).use(recorder(seen));
      expect((await app.fetch(get('/query'))).status).toBe(400);
      expect((await app.fetch(post('{}'))).status).toBe(400);
      expect(seen).toEqual([400, 400]);
    });

    it('a header set after next() reaches the translated answer', async () => {
      const app = build({ onRefusal: translate }).use(async (ctx, next) => {
        await next();
        ctx.header('x-frame-options', 'DENY');
      });
      const response = await app.fetch(get('/private', 'nobody'));
      expect(response.status).toBe(401);
      expect(response.headers.get('x-frame-options')).toBe('DENY');
    });

    it('onSend hooks run on the translated answer', async () => {
      const app = build({ onRefusal: translate }).onSend((_ctx, response) => {
        response.headers.set('x-status', String(response.status));
      });
      expect((await app.fetch(get('/private', 'nobody'))).headers.get('x-status')).toBe('401');
      expect((await app.fetch(get('/query'))).headers.get('x-status')).toBe('400');
    });
  });

  describe('context headers follow the rule of the other error answers', () => {
    const early: MiddlewareHandler<Record<string, unknown>> = async (ctx, next) => {
      ctx.setCookie('sid', 'new');
      ctx.header('content-encoding', 'gzip');
      ctx.header('access-control-allow-origin', '*');
      return next();
    };

    it('keeps CORS, and leaves out set-cookie and the headers that describe a body', async () => {
      const response = await build({ onRefusal: translate }, [early]).fetch(get('/private', 'nobody'));
      expect(response.status).toBe(401);
      expect(response.headers.get('access-control-allow-origin')).toBe('*');
      expect(response.headers.getSetCookie()).toEqual([]);
      expect(response.headers.get('content-encoding')).toBeNull();
    });

    it('sends the cookies the translator asks for', async () => {
      const own = build({ onRefusal: () => new Response(null, { status: 401, headers: { 'set-cookie': 'sid=; Max-Age=0' } }) }, [early]);
      expect((await own.fetch(get('/private', 'nobody'))).headers.getSetCookie()).toEqual(['sid=; Max-Age=0']);

      const viaJson = build({ onRefusal: (error, ctx) => ctx.status(error.status).json({ code: error.code }) }, [early]);
      const response = await viaJson.fetch(get('/private', 'nobody'));
      expect(response.status).toBe(401);
      expect(response.headers.getSetCookie()).toEqual(['sid=new; Secure; HttpOnly; SameSite=Lax']);
    });

    it('a middleware that returns nothing adds its headers, as to any response', async () => {
      const cookie: MiddlewareHandler<Record<string, unknown>> = async (ctx, next) => {
        ctx.setCookie('sid', 'new');
        await next();
      };
      const response = await build({ onRefusal: translate }, [cookie]).fetch(get('/private', 'nobody'));
      expect(response.headers.getSetCookie()).toEqual(['sid=new; Secure; HttpOnly; SameSite=Lax']);
    });
  });
});

import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

interface User {
  id: string;
  role: 'admin' | 'member';
}

const USERS: Record<string, User> = {
  ana: { id: 'ana', role: 'admin' },
  bia: { id: 'bia', role: 'member' },
};

const POSTS: Record<string, { author: string }> = { p1: { author: 'ana' } };

/** Modules typed with the app principal (apps usually declare it once via `TupikRegister`). */
function mod<const P extends string = ''>(prefix?: P) {
  return createModule<Record<string, unknown>, P, User>((prefix ?? '') as P);
}

function passthrough<T>(): StandardSchemaV1<unknown, T> {
  return { '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value: value as T }) } };
}

function request(path: string, user?: string, init: RequestInit = {}): Request {
  const headers = new Headers(init.headers);
  if (user !== undefined) headers.set('authorization', user);
  return new Request('http://localhost' + path, { ...init, headers });
}

function appWithAuth() {
  return createApp({ authenticate: (ctx) => USERS[ctx.req.headers.get('authorization') ?? ''] ?? null });
}

async function problem(response: Response): Promise<Record<string, unknown>> {
  expect(response.headers.get('content-type')).toContain('application/problem+json');
  return (await response.json()) as Record<string, unknown>;
}

describe('access — required per route', () => {
  it('register throws a teaching error for a route without access and no module default', () => {
    const module = createModule('/x');
    // A JS caller (no type check) can still omit `access`.
    (module as unknown as { get: (path: string, options: object) => unknown }).get('/', { handler: () => 'x' });
    expect(() => createApp().register(module)).toThrow(
      "GET /x has no access rule: declare access: 'public' or a policy",
    );
  });

  it("accepts access: 'public' without authenticate", async () => {
    const app = createApp().register(createModule().get('/', { access: 'public', handler: () => 'ok' }));
    const response = await app.fetch(request('/'));
    expect(await response.text()).toBe('ok');
  });

  it('applies the module default from createModule options and from .access()', async () => {
    const a = createModule('/a', { access: 'public' }).get('/', { handler: () => 'a' });
    const b = mod('/b').access('authenticated').get('/', { handler: (ctx) => ctx.principal.id });
    const app = appWithAuth().register(a, b);
    expect(await (await app.fetch(request('/a'))).text()).toBe('a');
    expect((await app.fetch(request('/b'))).status).toBe(401);
    expect(await (await app.fetch(request('/b', 'bia'))).text()).toBe('bia');
  });

  it('a route access overrides the module default', async () => {
    const module = mod('/m')
      .access('authenticated')
      .get('/open', { access: 'public', handler: () => 'open' });
    const app = appWithAuth().register(module);
    expect((await app.fetch(request('/m/open'))).status).toBe(200);
  });

  it('register throws when a route needs a principal but the app has no authenticate', () => {
    const module = createModule().get('/me', { access: 'authenticated', handler: () => 'me' });
    expect(() => createApp().register(module)).toThrow('createApp({ authenticate })');
  });

  it('rejects an unknown access value where the route is declared', () => {
    const module = createModule() as unknown as { get: (path: string, options: object) => unknown };
    expect(() => module.get('/', { access: 'admin', handler: () => 'x' })).toThrow('GET / has an unknown access rule');
  });
});

describe('access — authentication', () => {
  it("'authenticated' answers 401 problem+json without a principal", async () => {
    const app = appWithAuth().register(mod().get('/me', { access: 'authenticated', handler: () => 'me' }));
    const response = await app.fetch(request('/me'));
    expect(response.status).toBe(401);
    expect(await problem(response)).toMatchObject({ status: 401, code: 'UNAUTHORIZED', title: 'Unauthorized' });
  });

  it('exposes the principal to the handler', async () => {
    const app = appWithAuth().register(
      mod().get('/me', { access: 'authenticated', handler: (ctx) => ({ id: ctx.principal.id }) }),
    );
    await expect((await app.fetch(request('/me', 'ana'))).json()).resolves.toEqual({ id: 'ana' });
  });

  it("auth: 'optional' runs authenticate but lets anonymous requests through", async () => {
    const app = appWithAuth().register(
      mod().get('/feed', { access: { auth: 'optional' }, handler: (ctx) => ctx.principal?.id ?? 'anon' }),
    );
    expect(await (await app.fetch(request('/feed'))).text()).toBe('anon');
    expect(await (await app.fetch(request('/feed', 'bia'))).text()).toBe('bia');
  });

  it("'public' never calls authenticate", async () => {
    const authenticate = vi.fn(() => USERS['ana'] ?? null);
    const app = createApp({ authenticate }).register(
      mod().get('/', { access: 'public', handler: (ctx) => String(ctx.principal) }),
    );
    expect(await (await app.fetch(request('/', 'ana'))).text()).toBe('null');
    expect(authenticate).not.toHaveBeenCalled();
  });

  it('runs after app and module middleware, so CORS-like headers reach the 401', async () => {
    const seen: string[] = [];
    const app = createApp({
      authenticate: (ctx): User | null => {
        seen.push('authenticate:' + String(ctx.rawStore.get('session')));
        return null;
      },
    })
      .use(async (ctx, next) => {
        ctx.header('access-control-allow-origin', 'https://app.test');
        return next();
      })
      .register(
        mod()
          .use(async (ctx, next) => {
            ctx.rawStore.set('session', 's1');
            return next();
          })
          .get('/me', { access: 'authenticated', handler: () => 'me' }),
      );
    const response = await app.fetch(request('/me'));
    expect(response.status).toBe(401);
    expect(response.headers.get('access-control-allow-origin')).toBe('https://app.test');
    expect(seen).toEqual(['authenticate:s1']);
  });
});

describe('access — policies', () => {
  const adminOnly = (ctx: { principal: User }) => ctx.principal.role === 'admin';

  it('a policy function requires a principal and answers 403 when it returns false', async () => {
    const app = appWithAuth().register(mod().get('/admin', { access: adminOnly, handler: () => 'secret' }));
    expect((await app.fetch(request('/admin'))).status).toBe(401);
    const denied = await app.fetch(request('/admin', 'bia'));
    expect(denied.status).toBe(403);
    expect(await problem(denied)).toMatchObject({ code: 'FORBIDDEN' });
    expect(await (await app.fetch(request('/admin', 'ana'))).text()).toBe('secret');
  });

  it('a policy may answer with its own Response', async () => {
    const app = appWithAuth().register(
      mod().get('/x', { access: () => new Response('teapot', { status: 418 }), handler: () => 'x' }),
    );
    expect((await app.fetch(request('/x', 'bia'))).status).toBe(418);
  });

  it('fails closed: only `true` grants access', async () => {
    const app = appWithAuth().register(
      mod().get('/x', {
        access: (() => undefined) as unknown as () => boolean,
        handler: () => 'x',
      }),
    );
    expect((await app.fetch(request('/x', 'ana'))).status).toBe(403);
  });

  it('runs after params validation, with typed params', async () => {
    const check = vi.fn((ctx: { params: { id: string } }) => ctx.params.id === 'ok');
    const params: StandardSchemaV1<unknown, { id: string }> = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: (value) => {
          const id = (value as { id: string }).id;
          return id === 'bad' ? { issues: [{ message: 'bad id', path: ['id'] }] } : { value: { id } };
        },
      },
    };
    const app = appWithAuth().register(
      mod().get('/x/:id', {
        schema: { params },
        access: { check },
        handler: () => 'x',
      }),
    );
    expect((await app.fetch(request('/x/bad', 'ana'))).status).toBe(400);
    expect(check).not.toHaveBeenCalled();
    expect((await app.fetch(request('/x/ok', 'ana'))).status).toBe(200);
  });
});

describe('access — owner (BOLA)', () => {
  const postsModule = (mismatch?: 403 | 404) =>
    createModule('/posts').get('/:id', {
      schema: { params: passthrough<{ id: string }>() },
      access: {
        owner: (ctx) => POSTS[ctx.params.id]?.author,
        ...(mismatch === undefined ? {} : { ownerMismatch: mismatch }),
      },
      handler: (ctx) => ({ id: ctx.params.id }),
    });

  it('lets the owner read the record', async () => {
    const app = appWithAuth().register(postsModule());
    expect((await app.fetch(request('/posts/p1', 'ana'))).status).toBe(200);
  });

  it('answers 404 to another user by default (existence is not revealed)', async () => {
    const app = appWithAuth().register(postsModule());
    const response = await app.fetch(request('/posts/p1', 'bia'));
    expect(response.status).toBe(404);
    expect(await problem(response)).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('answers 404 for a missing record and 401 without a principal', async () => {
    const app = appWithAuth().register(postsModule());
    expect((await app.fetch(request('/posts/nope', 'ana'))).status).toBe(404);
    expect((await app.fetch(request('/posts/p1'))).status).toBe(401);
  });

  it('can answer 403 instead', async () => {
    const app = appWithAuth().register(postsModule(403));
    expect((await app.fetch(request('/posts/p1', 'bia'))).status).toBe(403);
  });

  it('compares with principalId when the principal has no id', async () => {
    const app = createApp({
      authenticate: (ctx) => ({ sub: ctx.req.headers.get('authorization') ?? '' }),
      principalId: (principal) => principal.sub,
    }).register(postsModule());
    expect((await app.fetch(request('/posts/p1', 'ana'))).status).toBe(200);
    expect((await app.fetch(request('/posts/p1', 'bia'))).status).toBe(404);
  });

  it('rejects owner with auth optional where the route is declared', () => {
    const module = createModule() as unknown as { get: (path: string, options: object) => unknown };
    expect(() => module.get('/', { access: { auth: 'optional', owner: () => 'x' }, handler: () => 'x' })).toThrow(
      'owner needs a principal',
    );
  });
});

import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';
import type { MiddlewareHandler } from '../types.js';

const bearer = (token: string) => new Request('http://localhost/x', { method: 'POST', headers: { authorization: `Bearer ${token}` } });

describe('ctx.getPrincipal', () => {
  it('lets middleware read the principal, calling authenticate once per request', async () => {
    let calls = 0;
    const seen: unknown[] = [];
    const byPrincipal: MiddlewareHandler<Record<string, unknown>> = async (ctx, next) => {
      seen.push(await ctx.getPrincipal());
      seen.push(await ctx.getPrincipal());
      return next();
    };
    const app = createApp({
      authenticate: (ctx) => {
        calls += 1;
        const token = ctx.req.headers.get('authorization')?.slice(7);
        return token === undefined ? null : { id: token };
      },
    })
      .use(byPrincipal)
      .register(createModule().post('/x', { access: 'authenticated', handler: (ctx) => ({ id: (ctx.principal as { id: string }).id }) }));

    const response = await app.fetch(bearer('u1'));
    expect(await response.json()).toEqual({ id: 'u1' });
    expect(seen).toEqual([{ id: 'u1' }, { id: 'u1' }]);
    expect(calls).toBe(1);
  });

  it('resolves null without authenticate or for an anonymous request, and keeps the 401 of access', async () => {
    const seen: unknown[] = [];
    const record: MiddlewareHandler<Record<string, unknown>> = async (ctx, next) => {
      seen.push(await ctx.getPrincipal());
      return next();
    };
    const open = createApp().use(record).register(createModule().get('/x', { access: 'public', handler: () => ({ ok: true }) }));
    await open.fetch(new Request('http://localhost/x'));
    const guarded = createApp({ authenticate: () => undefined })
      .use(record)
      .register(createModule().post('/x', { access: 'authenticated', handler: () => ({ ok: true }) }));
    expect((await guarded.fetch(new Request('http://localhost/x', { method: 'POST' }))).status).toBe(401);
    expect(seen).toEqual([null, null]);
  });

  it('turns a throwing authenticate into the error path, from middleware too', async () => {
    const app = createApp({
      exposeErrors: true,
      authenticate: () => {
        throw new Error('auth backend down');
      },
    })
      .onError((error) => new Response((error as Error).message, { status: 503 }))
      .use(async (ctx, next) => {
        await ctx.getPrincipal();
        return next();
      })
      .register(createModule().get('/x', { access: 'public', handler: () => ({ ok: true }) }));
    const response = await app.fetch(new Request('http://localhost/x'));
    expect(response.status).toBe(503);
    expect(await response.text()).toBe('auth backend down');
  });
});

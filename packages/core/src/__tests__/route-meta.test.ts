import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { getRouteMeta } from '../meta.js';
import { createModule } from '../module.js';
import type { RouteMeta } from '../meta.js';

describe('getRouteMeta', () => {
  it('exposes the matched route meta to middleware and handlers', async () => {
    const seen: (RouteMeta | undefined)[] = [];
    const app = createApp({ authenticate: () => ({ id: 'ana' }) })
      .use(async (ctx, next) => {
        seen.push(getRouteMeta(ctx));
        return next();
      })
      .register(
        createModule()
          .get('/open', { access: 'public', handler: () => ({ ok: true }) })
          .get('/mine', { access: 'authenticated', handler: (ctx) => ({ access: getRouteMeta(ctx)?.access }) }),
      );
    await app.fetch(new Request('https://x.example/open'));
    const mine = await app.fetch(new Request('https://x.example/mine'));
    expect(await mine.json()).toEqual({ access: 'authenticated' });
    expect(seen.map((meta) => meta && { access: meta.access, auth: meta.auth })).toEqual([
      { access: 'public', auth: 'none' },
      { access: 'authenticated', auth: 'required' },
    ]);
  });

  it('is undefined when no route matched and for a context the engine did not build', async () => {
    let unmatched: RouteMeta | undefined | 'unset' = 'unset';
    const app = createApp()
      .use(async (ctx, next) => {
        unmatched = getRouteMeta(ctx);
        return next();
      })
      .register(createModule().get('/x', { access: 'public', handler: () => ({}) }));
    expect((await app.fetch(new Request('https://x.example/nope'))).status).toBe(404);
    expect(unmatched).toBeUndefined();
    expect(getRouteMeta({})).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';
import { createApp, createModule, inspectRoutes } from '@tupik/core';
import { RATE_LIMITED_TAG, rateLimit } from '../index.js';

describe('rateLimit route tag', () => {
  it('marks every route behind it so `tupik audit` sees the limit', () => {
    const limited = createModule('/limited', { access: 'public' })
      .use(rateLimit({ windowMs: 1_000, limit: 5, trust: 'cloudflare' }))
      .post('/', { handler: (ctx) => ctx.json({ ok: true }) });
    const open = createModule('/open', { access: 'public' }).post('/', { handler: (ctx) => ctx.json({ ok: true }) });
    const routes = inspectRoutes(createApp().register(limited).register(open));
    const tagsOf = (path: string) => routes.find((route) => route.path === path)?.meta.tags;
    expect(tagsOf('/limited')?.has(RATE_LIMITED_TAG)).toBe(true);
    expect(tagsOf('/open')?.has(RATE_LIMITED_TAG)).toBe(false);
  });
});

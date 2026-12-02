import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { fuzz, generateAccessTests } from '../index.js';

/** A CSRF-like guard that runs before `access`: writes without the token answer 403, signed in or not. */
function guardedApp(seen: string[] = []) {
  return createApp({ authenticate: (ctx) => (ctx.req.headers.get('x-user') === 'ana' ? { id: 'ana' } : null) })
    .use(async (ctx, next) => {
      seen.push(ctx.req.headers.get('x-csrf') ?? '-');
      if (ctx.req.method === 'POST' && ctx.req.headers.get('x-csrf') !== 'pair') return new Response(null, { status: 403 });
      return next();
    })
    .register(
      createModule()
        .post('/notes', { access: 'authenticated', handler: () => ({ ok: true }) })
        .post('/contact', { access: 'public', handler: () => ({ ok: true }) }),
    );
}

const principals = { owner: { headers: { 'x-user': 'ana', 'x-csrf': 'pair' } }, other: { headers: { 'x-user': 'bia', 'x-csrf': 'pair' } } };

describe('principals.anonymous', () => {
  it('is how generated access tests send the request without a principal', async () => {
    const [without] = generateAccessTests(guardedApp(), { principals });
    await expect(without?.run()).rejects.toThrow('answered 403; expected 401');
    const [anonymous] = generateAccessTests(guardedApp(), { principals: { ...principals, anonymous: { headers: { 'x-csrf': 'pair' } } } });
    await expect(anonymous?.run()).resolves.toBeUndefined();
  });

  it('is sent by fuzz for anonymous cases', async () => {
    const seen: string[] = [];
    const report = await fuzz(guardedApp(seen), { principals: { anonymous: { headers: { 'x-csrf': 'pair' } } }, seed: 1, runs: 2 });
    expect(report.failures).toEqual([]);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((token) => token === 'pair')).toBe(true);
  });
});

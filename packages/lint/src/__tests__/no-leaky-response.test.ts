import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-leaky-response';

describe('tupik/no-leaky-response', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['a stack trace in JSON', route(`async (ctx) => { try { return await load(); } catch (err) { return ctx.status(500).json({ error: err.message, stack: err.stack }); } }`), /stack trace/],
    ['a stack trace as text', route(`async (ctx) => { try { return await load(); } catch (e) { return ctx.text(String(e.stack)); } }`), /stack trace/],
    ['a stack trace in a returned object', route(`async () => { try { return await load(); } catch (e) { return { message: 'failed', trace: (e as Error).stack }; } }`), /stack trace/],
    ['the whole environment', route(`(ctx) => ctx.json(process.env)`), /whole environment/],
    ['the environment spread into the answer', route(`(ctx) => ctx.json({ ...ctx.runtime.env, ok: true })`), /whole environment/],
    ['the environment inlined in a page', route("(ctx) => ctx.html(`<script>window.ENV = ${JSON.stringify(process.env)}</script>`)"), /whole environment/],
    ['a secret variable in JSON', route(`(ctx) => ctx.json({ key: process.env.STRIPE_SECRET_KEY })`), /STRIPE_SECRET_KEY/],
    ['a secret binding in a returned object', route(`(ctx) => ({ token: ctx.runtime.env.API_TOKEN })`), /API_TOKEN/],
    ['a secret in a Response', `export const debug = (env: Env) => new Response(JSON.stringify({ db: env.DATABASE_URL }));`, /DATABASE_URL/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a stable error code', route(`async (ctx) => { try { return await load(); } catch (err) { ctx.deps.logger.error({ stack: err.stack }); return ctx.fail('load_failed'); } }`)],
    ['a public variable', route(`(ctx) => ctx.json({ key: process.env.STRIPE_PUBLISHABLE_KEY, api: process.env.PUBLIC_API_URL })`)],
    ['a secret used to call a service', route(`async (ctx) => { const res = await fetch(URL, { headers: { authorization: ctx.runtime.env.API_TOKEN } }); return ctx.json(await res.json()); }`)],
    ['a secret passed to a function whose result is returned', route(`async (ctx) => ctx.json({ token: await sign(claims, ctx.runtime.env.JWT_SECRET) })`)],
    ['a returned call that uses a secret', route(`async (ctx) => fetch(URL, { headers: { authorization: process.env.API_TOKEN } })`)],
    ['one non-secret variable', route(`(ctx) => ctx.json({ region: process.env.AWS_REGION, version: process.env.APP_VERSION })`)],
    ['a field named stack that is data', route(`(ctx) => ctx.json({ stack: ['node', 'postgres'] })`)],
    ['reading JSON from a response', `export const load = async (res: Response, env: Env) => { const data = await res.json(); return data; };`],
    ['a question about the environment', route(`(ctx) => ({ hasEnv: ctx.runtime.env !== undefined, signed: typeof process.env.JWT_SECRET === 'string' })`)],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('covers the other ways a value becomes the response', () => {
    expect(findings(RULE, route('() => ({ env: import.meta.env })'), 'routes.mts')).toHaveLength(1);
    expect(findings(RULE, route('(ctx) => `key=${process.env.API_SECRET}`'))).toHaveLength(1);
    expect(findings(RULE, route('(ctx) => { if (ctx.query.debug) return Bun.env; return {}; }'))).toHaveLength(1);
    expect(findings(RULE, route('(ctx) => ctx.json({ stack: err.stack, env: process.env })'))).toHaveLength(2);
    expect(findings(RULE, route('(ctx) => { const make = () => { return { stack: err.stack }; }; return load(make); }'))).toHaveLength(0);
    expect(findings(RULE, route('(ctx) => { return; }'))).toHaveLength(0);
    expect(findings(RULE, route('(ctx) => ctx.json({ env: [ctx.deps[name]], item: list[0], cb: () => err.stack })'))).toHaveLength(0);
  });
});

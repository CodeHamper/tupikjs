import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-timing-unsafe-compare';

describe('tupik/no-timing-unsafe-compare', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['a webhook signature', route(`async (ctx) => { const signature = ctx.req.headers.get('x-signature'); const expected = await hmac(ctx.deps.secret, await ctx.req.text()); if (signature !== expected) return ctx.status(401).json({}); return {}; }`, '', 'post', '/'), /constant time/],
    ['a header compared in place', route(`(ctx) => { if (ctx.req.headers.get('x-api-key') === ctx.deps.config.adminKey) return ctx.json({}); return ctx.status(401).json({}); }`), /"x-api-key" header/],
    ['an API key', `export const isAdmin = (apiKey: string, env: Env) => apiKey === env.ADMIN_API_KEY;`, /"apiKey"/],
    ['a token against the stored one', `export const check = (input: string, user: User) => user.resetToken == input;`, /"resetToken"/],
    ['a password hash', `export const verify = (computedHash: string, user: User) => computedHash === user.passwordHash;`, /"passwordHash"/],
    ['a CSRF token', `if (ctx.cookie('csrf') !== csrfToken) throw new Error('csrf');`, /"csrfToken"/],
    ['a bare token against the stored token', `export const ok = (token: string, session: Session) => token === session.token;`, /"token"/],
    ['an environment secret', `export const ok = (value: string, env: Env) => value === env.WEBHOOK_SECRET;`, /WEBHOOK_SECRET/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a presence check', `if (token === undefined || token === null || token === '') return;`],
    ['a typeof check', `if (typeof secret !== 'string') throw new Error('missing');`],
    ['a kind of token', `if (node.tokenType === expected.tokenType) next();`],
    ['a length check', `if (signature.length !== expected.length) return false;`],
    ['a password typed twice', `if (password !== passwordConfirm) errors.push('mismatch');`],
    ['a constant-time helper', `export const ok = (a: Buffer, b: Buffer) => timingSafeEqual(a, b);`],
    ['a comparison of ids', `if (row.ownerId !== ctx.principal.id) return ctx.status(404).json({});`],
    ['a literal scheme', `if (scheme !== 'Bearer' || token === '') return null;`],
    ['an algorithm name', `if (header.alg !== options.algorithm) return null;`],
    ['a token of a header list', `export const has = (value: string, token: string) => value.split(',').some((part) => part.trim().toLowerCase() === token);`],
    ['a content hash used as a cache key', `if (entry.hash === hashText(source) && cache.llmsHash !== llmsHash) hits += 1;`],
    ['a new password that must differ', `if (newPassword === oldPassword) errors.push('same');`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('does not treat other calls and dynamic members as secrets', () => {
    expect(findings(RULE, 'if (compute(a) === load(b)) next();')).toHaveLength(0);
    expect(findings(RULE, 'if (map.get("signature") === items[index]) next();')).toHaveLength(0);
    expect(findings(RULE, 'if (ctx.req.headers.get("user-agent") === agent) next();')).toHaveLength(0);
    expect(findings(RULE, 'if (ctx.req.headers.get("Authorization") === `Bearer ${expected}`) next();')).toHaveLength(0);
    expect(findings(RULE, 'if (ctx.req.headers.get("Authorization") === expected) next();')).toHaveLength(1);
  });
});

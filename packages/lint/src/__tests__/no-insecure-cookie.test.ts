import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-insecure-cookie';

describe('tupik/no-insecure-cookie', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['secure: false', route(`(ctx) => ctx.setCookie('theme', ctx.query.theme, { secure: false }).json({})`), /plain HTTP/],
    ['sameSite: false', route(`(ctx) => ctx.setCookie('prefs', 'a', { sameSite: false }).json({})`), /CSRF/],
    ['httpOnly: false on a session cookie', route(`(ctx) => ctx.setCookie('session', id, { httpOnly: false }).json({})`), /"session"/],
    ['serializeCookie with the default turned off', `export const header = serializeCookie('refresh_token', value, { secure: false, maxAge: 3600 });`, /plain HTTP/],
    ['a Set-Cookie written by hand', route("(ctx) => ctx.header('set-cookie', `sid=${id}; Path=/`).json({})"), /without HttpOnly, Secure, SameSite/],
    ['a Set-Cookie missing one attribute', route("(ctx) => new Response(null, { headers: { 'Set-Cookie': `sid=${id}; Path=/; HttpOnly; Secure` } })"), /without SameSite/],
    ['headers.append of a cookie string', `export const add = (headers: Headers, id: string) => headers.append('Set-Cookie', 'sid=' + id + '; HttpOnly');`, /without Secure, SameSite/],
    ['session options with secure off', `export const sessions = session({ store, cookie: { name: 'sid', secure: false } });`, /plain HTTP/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['the secure defaults', route(`(ctx) => ctx.setCookie('session', id).json({})`)],
    ['options that keep the defaults', route(`(ctx) => ctx.setCookie('session', id, { maxAge: 3600, path: '/', sameSite: 'Strict' }).json({})`)],
    ['secure switched by environment', route(`(ctx) => ctx.setCookie('session', id, { secure: ctx.deps.config.production }).json({})`)],
    ['a CSRF cookie the page reads', route(`(ctx) => ctx.setCookie('csrf', token, { httpOnly: false }).json({})`)],
    ['a preference the page reads', route(`(ctx) => ctx.setCookie('theme', 'dark', { httpOnly: false }).json({})`)],
    ['a complete Set-Cookie string', route("(ctx) => ctx.header('set-cookie', `sid=${id}; Path=/; HttpOnly; Secure; SameSite=Lax`).json({})")],
    ['a cookie being deleted', route("(ctx) => ctx.header('set-cookie', 'sid=; Path=/; Max-Age=0').json({})")],
    ['a serialized cookie passed through', route(`(ctx) => ctx.header('set-cookie', serializeCookie('sid', id)).json({})`)],
    ['reading a cookie', route(`(ctx) => ctx.json({ theme: ctx.cookie('theme') })`)],
    ['cross-site cookie with Secure', route(`(ctx) => ctx.setCookie('embed', id, { sameSite: 'None', secure: true }).json({})`)],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('covers the remaining shapes', () => {
    expect(findings(RULE, route("(ctx) => ctx.setCookie('embed', id, { sameSite: 'None', secure: false }).json({})"))).toHaveLength(2);
    expect(findings(RULE, route("(ctx) => ctx.header('set-cookie', 'csrf=' + token + '; Secure; SameSite=Strict').json({})"))).toHaveLength(0);
    expect(findings(RULE, route("(ctx) => ctx.header('set-cookie', value).json({})"))).toHaveLength(0);
    expect(findings(RULE, route("(ctx) => ctx.header('set-cookie', 'not a cookie').json({})"))).toHaveLength(0);
    expect(findings(RULE, route("(ctx) => ctx.header('set-cookie', `sid=${id}; ${flags}`).json({})"))).toHaveLength(0);
    expect(findings(RULE, route("(ctx) => ctx.setCookie('sid', id, options).json({})"))).toHaveLength(0);
    expect(findings(RULE, "export const settings = { cookie: { secure: false } };")).toHaveLength(0);
    expect(findings(RULE, "export const sessions = session({ cookie: cookieOptions });")).toHaveLength(0);
  });
});

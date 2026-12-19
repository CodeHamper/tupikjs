import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-open-redirect';

describe('tupik/no-open-redirect', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['ctx.redirect of a query value', route(`(ctx) => ctx.redirect(ctx.query.next)`), /open redirect/],
    ['a default does not validate', route(`(ctx) => ctx.redirect(ctx.query.next ?? '/')`), /open redirect/],
    ['a single slash prefix', route(`(ctx) => ctx.redirect('/' + ctx.query.next)`), /open redirect/],
    ['Response.redirect', route(`(ctx) => Response.redirect(ctx.query.returnTo, 302)`), /open redirect/],
    ['a Location header', route(`(ctx) => ctx.status(302).header('Location', ctx.body.url).text('')`), /open redirect/],
    ['a location in response headers', route(`(ctx) => new Response(null, { status: 302, headers: { location: ctx.query.next } })`), /open redirect/],
    ['a local read from the URL', route(`(ctx) => { const next = new URL(ctx.req.url).searchParams.get('next'); return ctx.redirect(next ?? '/'); }`), /open redirect/],
    ['the request path echoed back', route(`(ctx) => { const url = new URL(ctx.req.url); return ctx.redirect(url.pathname + '/'); }`), /open redirect/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a fixed path', route(`(ctx) => ctx.redirect('/login')`)],
    ['a path under a fixed prefix', route(`(ctx) => ctx.redirect(\`/docs/\${ctx.params.slug}\`)`)],
    ['a fixed origin', route(`(ctx) => ctx.redirect(\`https://app.example/orders/\${ctx.params.id}\`)`)],
    ['an encoded query value', route(`(ctx) => ctx.redirect('/login?next=' + encodeURIComponent(ctx.query.next))`)],
    ['a checked local path', route(`(ctx) => { const next = ctx.query.next; if (!next.startsWith('/') || next.startsWith('//')) return ctx.redirect('/'); return ctx.redirect(next); }`)],
    ['a check in a conditional', route(`(ctx) => ctx.redirect(isLocalPath(ctx.query.next) ? ctx.query.next : '/')`)],
    ['a destination from the server', route(`async (ctx) => ctx.redirect(await ctx.deps.billing.portalUrl(ctx.principal.id))`)],
    ['a location field that is not a header', route(`async (ctx) => ctx.deps.db.insert(places).values({ location: ctx.body.location })`)],
    ['a canonical path computed by the app', route(`(ctx) => { const url = new URL(ctx.req.url); const location = canonical(url.pathname); return new Response(null, { status: 308, headers: { location: location + url.search } }); }`)],
    ['a path with its leading slashes collapsed', route(`(ctx) => { const url = new URL(ctx.req.url); return ctx.redirect(url.pathname.replace(/^\\/+/, '/') + url.search, 303); }`)],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('checks location in every way to set headers', () => {
    expect(findings(RULE, route('(ctx) => new Response(null, { status: 302, headers: new Headers({ Location: ctx.query.next }) })'))).toHaveLength(1);
    expect(findings(RULE, route('(ctx) => ctx.status(302).setHeaders({ location: ctx.query.next }).text("")'))).toHaveLength(1);
    expect(findings(RULE, route('(ctx) => { ctx.resHeaders.set("location", ctx.query.next); return ctx.status(302).text(""); }'))).toHaveLength(1);
    expect(findings(RULE, route('(ctx) => ctx.redirect(...ctx.deps.args)'))).toHaveLength(0);
    expect(findings(RULE, 'export const place = { location: ctx.query.next };')).toHaveLength(0);
    expect(findings(RULE, 'export const place = [{ location: ctx.query.next }];')).toHaveLength(0);
  });
});

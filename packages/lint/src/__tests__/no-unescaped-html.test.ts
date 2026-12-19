import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-unescaped-html';

describe('tupik/no-unescaped-html', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['a query value in ctx.html', route(`(ctx) => ctx.html(\`<h1>Results for \${ctx.query.q}</h1>\`)`), /html\(\)/],
    ['concatenation with a route param', route(`(ctx) => ctx.html('<p>' + ctx.params.id + '</p>')`), /XSS/],
    ['a local copy', route(`(ctx) => { const name = ctx.query.name; return ctx.html(\`<b>\${name}</b>\`); }`), /XSS/],
    ['a destructured query', route(`({ query, html }) => html(\`<b>\${query.name}</b>\`)`), /XSS/],
    ['a text/html Response', route(`(ctx) => new Response(\`<p>\${ctx.query.msg}</p>\`, { headers: { 'content-type': 'text/html; charset=utf-8' } })`), /text\/html/],
    ['JSON placed in a script without encoding', route(`(ctx) => ctx.html(\`<script>window.q = \${JSON.stringify(ctx.query)}</script>\`)`), /XSS/],
    ['innerHTML from the location', `const el = document.querySelector('#out')!;
el.innerHTML = '<b>' + location.hash.slice(1) + '</b>';`, /innerHTML/],
    ['a search param read from the request URL', route(`(ctx) => { const url = new URL(ctx.req.url); return ctx.html(\`<i>\${url.searchParams.get('q')}</i>\`); }`), /XSS/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['an escaped value', route(`(ctx) => ctx.html(\`<h1>\${escapeHtml(ctx.query.q)}</h1>\`)`)],
    ['an escaped local', route(`(ctx) => { const q = escapeHtml(String(ctx.query.q)); return ctx.html(\`<h1>\${q}</h1>\`); }`)],
    ['static markup', route(`(ctx) => ctx.html('<h1>Hello</h1>')`)],
    ['a number from the request', route(`(ctx) => ctx.html(\`<p>Page \${Number(ctx.query.page)}</p>\`)`)],
    ['data that does not come from the request', route(`(ctx) => ctx.html(\`<p>\${ctx.deps.config.title}</p>\`)`)],
    ['a JSON response', route(`(ctx) => ctx.json({ q: ctx.query.q })`)],
    ['a plain text response', route(`(ctx) => new Response(ctx.query.msg, { headers: { 'content-type': 'text/plain' } })`)],
    ['an allow-list of characters', route(`(ctx) => ctx.html(\`<p>\${String(ctx.query.slug).replace(/[^a-z0-9-]/g, '')}</p>\`)`)],
    ['the length of a value', route(`(ctx) => ctx.html(\`<p>\${ctx.query.q.length} characters</p>\`)`)],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('checks dangerouslySetInnerHTML in JSX', () => {
    const page = (value: string): string => `export default (ctx) => <div dangerouslySetInnerHTML={{ __html: ${value} }} />;`;
    expect(findings(RULE, page('ctx.query.bio'), 'page.tsx')).toHaveLength(1);
    expect(findings(RULE, page('sanitize(ctx.query.bio)'), 'page.tsx')).toHaveLength(0);
    expect(findings(RULE, page('post.html'), 'page.tsx')).toHaveLength(0);
    expect(findings(RULE, 'export default (ctx) => <p>{ctx.query.bio}</p>;', 'page.tsx')).toHaveLength(0);
  });

  it('follows request data through the shapes a handler uses', () => {
    const flagged = [
      "(ctx) => ctx.html(`<b>${ctx.cookie('name')}</b>`)",
      "(ctx) => ctx.html('<ul>' + Object.values(ctx.query).join('') + '</ul>')",
      "(ctx) => { let msg = ''; msg = ctx.query.msg; return ctx.html(`<p>${msg}</p>`); }",
      "(ctx) => { let out = ''; for (const key of Object.keys(ctx.query)) out += key; return ctx.html(`<p>${Object.keys(ctx.query).map((key) => `<i>${key}</i>`)}</p>`); }",
      "(ctx) => ctx.html(`<p>${ctx.query.a ? ctx.query.a : 'none'}</p>`)",
      "({ query: { q = '' }, html }) => html(`<p>${q}</p>`)",
      "(ctx) => { const [first, ...rest] = ctx.query.tags; return ctx.html(`<p>${first}${rest}</p>`); }",
      "async (ctx) => { const form = await ctx.req.formData(); return ctx.html(`<p>${form.get('name')}</p>`); }",
      "(ctx) => ctx.html(`<p>${decodeURIComponent(ctx.params.id).trim().toUpperCase()}</p>`)",
      "(ctx) => ctx.html(`<p>${[ctx.query.a, 'x'].concat(['y'])}</p>`)",
      "(ctx) => ctx.html(`<p>${{ ...ctx.query }.q}</p>`)",
      "(ctx) => { const el = document.createElement('div'); el.insertAdjacentHTML('beforeend', ctx.query.html); document.write(ctx.query.html); return ctx.json({}); }",
    ];
    for (const handler of flagged) expect(findings(RULE, route(handler)).length, handler).toBeGreaterThan(0);
  });

  it('does not follow what is not the value itself', () => {
    const clean = [
      "(ctx) => ctx.html(`<p>${Math.max(ctx.query.a, 1)} ${Number.parseInt(ctx.query.b, 10)}</p>`)",
      "(ctx) => ctx.html(`<p>${ctx.query.q.includes('x') ? 'yes' : 'no'}</p>`)",
      "(ctx) => ctx.html(`<p>${LABELS[ctx.query.kind]}</p>`)",
      "(ctx) => { try { return ctx.html('<p>ok</p>'); } catch (error) { return ctx.html(`<p>${error}</p>`); } }",
      "(ctx) => new Response(`<p>${ctx.query.msg}</p>`, { headers })",
      "(ctx) => new Response(`<p>${ctx.query.msg}</p>`, { headers: { 'x-frame-options': 'DENY' } })",
      "(ctx) => { function inner(ctx) { return ctx; } const q = 1; return ctx.html(`<p>${q}</p>`); }",
    ];
    for (const handler of clean) expect(findings(RULE, route(handler)), handler).toHaveLength(0);
  });
});

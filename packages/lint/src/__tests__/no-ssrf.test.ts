import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-ssrf';

describe('tupik/no-ssrf', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['a URL from the query string', route(`async (ctx) => fetch(ctx.query.url)`), /SSRF/],
    ['a URL from the body through a local', route(`async (ctx) => { const target = ctx.body.webhook; const res = await fetch(target, { method: 'POST' }); return res.status; }`), /SSRF/],
    ['a host from the request', route(`async (ctx) => fetch(\`https://\${ctx.query.host}/status\`)`), /SSRF/],
    ['new URL of request data', route(`async (ctx) => fetch(new URL(ctx.query.url))`), /SSRF/],
    ['a relative part that can be absolute', route(`async (ctx) => fetch(new URL(ctx.query.path, 'https://api.example'))`), /SSRF/],
    ['a presence check is not validation', route(`async (ctx) => { const url = ctx.query.url; if (!url) return ctx.status(400).json({}); return fetch(url); }`), /SSRF/],
    ['the body read with json()', route(`async (ctx) => { const { callback } = await ctx.req.json(); return fetch(callback); }`), /SSRF/],
    ['node http.get', `import https from 'node:https';\n` + route(`(ctx) => https.get(ctx.query.url)`), /SSRF/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a fixed origin with a param in the path', route(`async (ctx) => fetch(\`https://api.example/users/\${ctx.params.id}\`)`)],
    ['an encoded query value', route(`async (ctx) => fetch('https://api.example/search?q=' + encodeURIComponent(ctx.query.q))`)],
    ['a base chosen by the code', route(`async (ctx) => fetch(\`\${ctx.deps.config.apiUrl}/users/\${ctx.params.id}\`)`)],
    ['a static URL', route(`async () => fetch('https://api.example/health')`)],
    ['a host checked against an allow-list', route(`async (ctx) => { const target = new URL(ctx.query.url); if (!ALLOWED_HOSTS.has(target.hostname)) return ctx.status(400).json({}); return fetch(target); }`)],
    ['an assertion before the call', route(`async (ctx) => { const url = ctx.body.url; assertPublicUrl(url); return fetch(url); }`)],
    ['a lookup of the destination by key', route(`async (ctx) => fetch(SERVICES[ctx.params.name])`)],
    ['a URL returned by a function of the app', route(`async (ctx) => fetch(resolveWebhook(ctx.params.id))`)],
    ['request data only in the body of the call', route(`async (ctx) => fetch('https://api.example/items', { method: 'POST', body: JSON.stringify(ctx.body) })`)],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('judges the part of the URL that names the host', () => {
    const flagged = [
      "async (ctx) => { const base = `https://${ctx.query.host}`; return fetch(base + '/status'); }",
      "async (ctx) => fetch('https://' + REGION + '.' + ctx.query.zone + '/x')",
      "async (ctx) => fetch(new Request(ctx.body.url, { method: 'POST' }))",
      "async (ctx) => axios.get(ctx.query.url)",
      "async (ctx) => fetch('//' + ctx.query.host)",
    ];
    for (const handler of flagged) expect(findings(RULE, route(handler)), handler).toHaveLength(1);
    const clean = [
      "async (ctx) => fetch(`./assets/${ctx.params.name}`)",
      "async (ctx) => fetch(`?page=${ctx.query.page}`)",
      "async (ctx) => fetch(`https://api.example?id=${ctx.query.id}`)",
      "async (ctx) => { const url = `https://api.example/items/${ctx.params.id}`; return fetch(url); }",
      "async (ctx) => fetch(...ctx.deps.args)",
      "async (ctx) => ctx.deps.client.fetch(ctx.query.url)",
      "async (ctx) => { if (isAllowed(ctx.query.url)) return fetch(ctx.query.url); return ctx.status(400).json({}); }",
      "async (ctx) => isAllowed(ctx.query.url) && fetch(ctx.query.url)",
    ];
    for (const handler of clean) expect(findings(RULE, route(handler)), handler).toHaveLength(0);
  });
});

import { h } from 'preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '@tupik/core';
import { createPages, definePage, INLINE_STYLE_HASHES, notFound } from '../index.js';
import { island } from '../island.js';
import { clearPrerender, collectBuildFiles } from '../prerender-registry.js';

beforeEach(() => clearPrerender());

const html = (path: string) => new Request('http://localhost' + path, { headers: { accept: 'text/html' } });
// The default document's island style needs its hash once a policy restricts styles (see inline-styles.test.ts).
const CSP = `default-src 'self'; style-src 'self' ${INLINE_STYLE_HASHES.island}`;
const SECURITY = { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff' };
const home = { default: definePage({ access: 'public', component: () => h('h1', null, 'Home') }) };
const buildFile = (name: string) => collectBuildFiles([]).find((file) => file.file === name);
/** The `<script>` tags a `script-src 'self'` policy blocks: no `src`, and not JSON-LD data. */
const blockedInlineScripts = (body: string): string[] =>
  [...body.matchAll(/<script\b([^>]*)>/gi)]
    .map(([tag, attributes = '']) => ({ tag, attributes }))
    .filter(({ attributes }) => !/\ssrc\s*=/i.test(attributes) && !/type\s*=\s*["']application\/ld\+json["']/i.test(attributes))
    .map(({ tag }) => tag);
/** A props schema with no fields: loader output is cut to nothing, which is all these pages need. */
const NoProps = { '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value }), jsonSchema: { output: () => ({ type: 'object', properties: {} }) } } } as never;

describe('headers option at runtime', () => {
  it('adds the headers to every page, 404 and redirect the app answers', async () => {
    const missing = definePage({ access: 'public', component: () => h('h1', null, 'Lost') });
    const pages = createPages({
      pages: {
        '/pages/index.tsx': home,
        '/pages/_404.tsx': { default: missing },
        '/pages/gone.tsx': { default: definePage({ access: 'public', props: NoProps, load: () => notFound(), component: () => null }) },
      },
      redirects: { '/old': '/' },
      headers: SECURITY,
    });
    const app = createApp().register(pages).notFound(pages.notFound);

    for (const response of [await app.fetch(html('/')), await app.fetch(html('/gone')), await app.fetch(html('/nowhere')), await app.fetch(new Request('http://localhost/old'))]) {
      expect(response.headers.get('content-security-policy')).toBe(CSP);
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    }
    const json = await app.fetch(new Request('http://localhost/nowhere'));
    expect(json.status).toBe(404);
    expect(json.headers.get('content-security-policy')).toBe(CSP);
  });

  it('adds the headers to the responses of a form post', async () => {
    const input = { '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value }) } } as never;
    const page = definePage({ access: 'public', component: () => null, action: { input, handle: () => undefined } });
    const app = createApp().register(createPages({ pages: { '/pages/signup.tsx': { default: page } }, headers: SECURITY }));
    const response = await app.fetch(
      new Request('http://localhost/signup', { method: 'POST', body: 'a=1', headers: { origin: 'http://localhost', 'content-type': 'application/x-www-form-urlencoded' } }),
    );
    expect(response.status).toBe(303);
    expect(response.headers.get('content-security-policy')).toBe(CSP);
  });

  it('keeps a header a loader response sets explicitly', async () => {
    const custom = definePage({
      access: 'public',
      props: NoProps,
      load: () => new Response('plain', { headers: { 'Content-Security-Policy': "default-src 'none'" } }),
      component: () => null,
    });
    const app = createApp().register(createPages({ pages: { '/pages/custom.tsx': { default: custom } }, headers: SECURITY }));
    const response = await app.fetch(new Request('http://localhost/custom'));
    expect(response.headers.get('content-security-policy')).toBe("default-src 'none'");
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await response.text()).toBe('plain');
  });

  it('leaves responses unchanged without the option', async () => {
    const app = createApp().register(createPages({ pages: { '/pages/index.tsx': home } }));
    expect((await app.fetch(html('/'))).headers.get('content-security-policy')).toBeNull();
  });
});

describe('_headers in the static build', () => {
  it('writes one /* block with every header, next to _redirects', () => {
    createPages({ pages: {}, redirects: { '/old': '/new' }, headers: SECURITY });
    expect(buildFile('_headers')).toMatchObject({
      path: '/_headers',
      body: `/*\n  Content-Security-Policy: ${CSP}\n  X-Content-Type-Options: nosniff\n`,
      contentType: 'text/plain; charset=utf-8',
    });
    expect(buildFile('_redirects')?.body).toBe('/old /new 308\n');
  });

  it('writes no _headers file without headers', () => {
    createPages({ pages: {} });
    expect(buildFile('_headers')).toBeUndefined();
  });
});

describe('headers validation', () => {
  it('refuses a name that is not an HTTP token', () => {
    expect(() => createPages({ pages: {}, headers: { '': 'x' } })).toThrow(/header name "" must be a non-empty HTTP token/);
    expect(() => createPages({ pages: {}, headers: { 'Bad Name': 'x' } })).toThrow(/header name "Bad Name"/);
    expect(() => createPages({ pages: {}, headers: { 'X:Colon': 'x' } })).toThrow(/header name/);
  });

  it('refuses a value with a line break or another control character', () => {
    expect(() => createPages({ pages: {}, headers: { 'X-A': 'a\r\nSet-Cookie: x=1' } })).toThrow(/header "X-A" must be a string without line breaks/);
    expect(() => createPages({ pages: {}, headers: { 'X-A': 'a\nb' } })).toThrow(/line breaks/);
    expect(() => createPages({ pages: {}, headers: { 'X-A': 'a\u0000b' } })).toThrow(/line breaks/);
    expect(() => createPages({ pages: {}, headers: { 'X-A': 'é€' } })).toThrow(/line breaks/);
  });

  it('accepts an empty value and a value with tabs', () => {
    expect(() => createPages({ pages: {}, headers: { 'X-Empty': '', 'X-Tab': 'a\tb' } })).not.toThrow();
  });
});

describe('prefetchRules', () => {
  it('keeps the inline script by default', async () => {
    const app = createApp().register(createPages({ pages: { '/pages/index.tsx': home }, prefetch: 'hover' }));
    const response = await app.fetch(html('/'));
    expect(response.headers.get('speculation-rules')).toBeNull();
    expect(await response.text()).toContain('<script type="speculationrules">');
  });

  it('announces the rules by header and drops the inline script in header mode', async () => {
    const app = createApp().register(createPages({ pages: { '/pages/index.tsx': home }, prefetch: 'eager', prefetchRules: 'header' }));
    const response = await app.fetch(html('/'));
    expect(response.headers.get('speculation-rules')).toBe('"/speculation-rules.json"');
    const body = await response.text();
    expect(body).not.toContain('speculationrules');
    expect(body).toContain('<h1>Home</h1>');
  });

  it('serves the rules file as speculationrules JSON, without the header', async () => {
    const app = createApp().register(createPages({ pages: { '/pages/index.tsx': home }, prefetch: 'hover', prefetchRules: 'header' }));
    const rules = await app.fetch(new Request('http://localhost/speculation-rules.json'));
    expect(rules.status).toBe(200);
    expect(rules.headers.get('content-type')).toBe('application/speculationrules+json');
    expect(rules.headers.get('speculation-rules')).toBeNull();
    expect(await rules.json()).toEqual({
      prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { selector_matches: '[data-no-prefetch]' } }] }, eagerness: 'moderate' }],
    });
  });

  it('writes the rules file and the header into _headers at build time', () => {
    createPages({ pages: { '/pages/index.tsx': home }, prefetch: 'eager', prefetchRules: 'header' });
    expect(buildFile('speculation-rules.json')).toMatchObject({ path: '/speculation-rules.json', contentType: 'application/speculationrules+json' });
    expect(buildFile('speculation-rules.json')?.body).toContain('"eagerness":"eager"');
    expect(buildFile('_headers')?.body).toBe('/*\n  Speculation-Rules: "/speculation-rules.json"\n');
  });

  it('keeps the rules file out of the build in inline mode', () => {
    createPages({ pages: { '/pages/index.tsx': home }, prefetch: 'hover' });
    expect(buildFile('speculation-rules.json')).toBeUndefined();
    expect(buildFile('_headers')).toBeUndefined();
  });

  it('refuses an inline script under a CSP without the keyword, and names the fix', () => {
    const strict = { headers: { 'Content-Security-Policy': "script-src 'self'" } };
    expect(() => createPages({ pages: {}, prefetch: 'hover', ...strict })).toThrow(/prefetchRules: 'header'/);
    expect(() => createPages({ pages: {}, prefetch: 'hover', prefetchRules: 'inline', ...strict })).toThrow(/inline speculation-rules/);
  });

  it('accepts an inline script when the CSP allows it, and the header mode under any CSP', () => {
    const allowed = { 'Content-Security-Policy': "script-src 'self' 'inline-speculation-rules'" };
    expect(() => createPages({ pages: {}, prefetch: 'hover', headers: allowed })).not.toThrow();
    expect(() => createPages({ pages: {}, prefetch: 'hover', prefetchRules: 'header', headers: { 'Content-Security-Policy': "script-src 'self'" } })).not.toThrow();
  });

  it('renders an island page with no inline script under script-src self', async () => {
    const Counter = island('Counter', () => h('button', null, 'Count'));
    const page = definePage({ access: 'public', component: () => h('main', null, h(Counter, {})) });
    const pages = createPages({ pages: { '/pages/index.tsx': { default: page } }, headers: { 'Content-Security-Policy': "script-src 'self'" } });
    const app = createApp().register(pages).notFound(pages.notFound);

    const body = await (await app.fetch(html('/'))).text();

    expect(body).toContain('data-island="Counter"');
    expect(blockedInlineScripts(body)).toEqual([]);
  });

  it('refuses prefetchRules without prefetch', () => {
    expect(() => createPages({ pages: {}, prefetchRules: 'header' })).toThrow(/prefetchRules needs prefetch/);
    expect(() => createPages({ pages: {}, prefetch: false, prefetchRules: 'inline' })).toThrow(/prefetchRules needs prefetch/);
  });

  it('refuses a page that takes the rules file path', () => {
    const page = { default: definePage({ access: 'public', component: () => null }) };
    expect(() => createPages({ pages: { '/pages/speculation-rules.json.tsx': page }, prefetch: 'hover', prefetchRules: 'header' })).toThrow(
      /speculation rules file/,
    );
  });
});

describe('header mode and the response hook', () => {
  it('does not add the document-only header to a non-HTML response', async () => {
    const app = createApp().register(createPages({ pages: {}, prefetch: 'hover', prefetchRules: 'header', headers: SECURITY }));
    const response = await app.fetch(new Request('http://localhost/speculation-rules.json'));
    expect(response.headers.get('content-security-policy')).toBe(CSP);
    expect(response.headers.get('speculation-rules')).toBeNull();
  });
});

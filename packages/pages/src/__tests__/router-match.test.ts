import { describe, expect, expectTypeOf, it } from 'vitest';
import { createApp } from '@tupik/core';
import { h } from 'preact';
import { createPages, definePage, href } from '../index.js';
import { matchPath, matchRoutes, parseRouteUrl, Router } from '../router.js';

/** The default environment of the package: Node, without a DOM. */
const params = (pattern: string, pathname: string) => matchPath(pattern, pathname)?.params;
const pick = (patterns: readonly string[], pathname: string) => matchRoutes(patterns.map((pattern) => ({ pattern })), pathname)?.pattern;

describe('matchPath', () => {
  it('needs no DOM', () => {
    expect(typeof document).toBe('undefined');
    expect(matchPath('/about', '/about')).toEqual({ pattern: '/about', params: {} });
    expect(() => Router({ routes: [] })).toThrow('pages: <Router> needs a browser DOM');
  });

  it('matches static text, exactly and case-sensitively', () => {
    expect(params('/', '/')).toEqual({});
    expect(params('/a/b', '/a/b')).toEqual({});
    for (const path of ['/', '/a', '/a/b/c', '/a/B', '/ab']) expect(params('/a/b', path)).toBeUndefined();
    expect(params('/', '/a')).toBeUndefined();
    // The browser holds the path encoded, the pattern may be written either way.
    expect(params('/olá', '/ol%C3%A1')).toEqual({});
    expect(params('/ol%C3%A1', '/ol%C3%A1')).toEqual({});
    expect(params('/olá', '/olá')).toEqual({});
  });

  it('reads one and several parameters', () => {
    expect(params('/posts/:slug', '/posts/hello')).toEqual({ slug: 'hello' });
    expect(params('/users/:id/posts/:post', '/users/7/posts/first')).toEqual({ id: '7', post: 'first' });
    expect(params('/posts/:slug', '/posts')).toBeUndefined();
    expect(params('/posts/:slug', '/posts/')).toBeUndefined();
    expect(params('/posts/:slug', '/posts/a/b')).toBeUndefined();
    expect(params('/:constructor', '/x')).toEqual({ constructor: 'x' });
  });

  it('reads text around a parameter, on the decoded value', () => {
    expect(params('/docs/:slug.md', '/docs/intro.md')).toEqual({ slug: 'intro' });
    expect(params('/og-:id.png', '/og-home.png')).toEqual({ id: 'home' });
    expect(params('/é:id', '/%C3%A97')).toEqual({ id: '7' });
    expect(params('/a:1/b:', '/a:1/b:')).toEqual({});
    for (const path of ['/docs/.md', '/docs/intro', '/docs/intro.txt', '/docs/a%2Fb.md']) expect(params('/docs/:slug.md', path)).toBeUndefined();
    // Overlapping prefix and suffix need a character each.
    expect(params('/a:id.a', '/a.a')).toBeUndefined();
  });

  it('gives a wildcard the rest of the path, without a slash at the start', () => {
    expect(params('/files/*path', '/files/a')).toEqual({ path: 'a' });
    expect(params('/files/*path', '/files/a%20b/c%C3%A1.txt')).toEqual({ path: 'a b/cá.txt' });
    expect(params('/:lang/*path', '/en/a/b')).toEqual({ lang: 'en', path: 'a/b' });
    expect(params('/files/*path', '/files')).toEqual({ path: '' });
    expect(params('/*path', '/')).toEqual({ path: '' });
    expect(params('/files/*path', '/other/a')).toBeUndefined();
  });

  it('ignores one slash at the end', () => {
    expect(params('/about', '/about/')).toEqual({});
    expect(params('/about/', '/about')).toEqual({});
    expect(params('/posts/:slug', '/posts/a/')).toEqual({ slug: 'a' });
    expect(params('/files/*path', '/files/a/')).toEqual({ path: 'a' });
    expect(params('/files/*path', '/files/')).toEqual({ path: '' });
    expect(params('/about', '/about//')).toBeUndefined();
  });

  it('decodes as the server and refuses separators in a parameter', () => {
    expect(params('/posts/:slug', '/posts/ol%C3%A1%20mundo')).toEqual({ slug: 'olá mundo' });
    expect(params('/posts/:slug', '/posts/100%25')).toEqual({ slug: '100%' });
    // An encoded percent sign is text, not a separator.
    expect(params('/posts/:slug', '/posts/a%252Fb')).toEqual({ slug: 'a%2Fb' });
    expect(params('/posts/:slug', '/posts/a%00b')).toEqual({ slug: 'a%00b' });
    for (const value of ['a%2Fb', 'a%2fb', 'a%5Cb', 'a%5cb', 'a\\b']) expect(params('/posts/:slug', `/posts/${value}`)).toBeUndefined();
    // In a wildcard they stay encoded, so they never become a path.
    expect(params('/files/*path', '/files/a%2fb/c%5cd')).toEqual({ path: 'a%2Fb/c%5Cd' });
    expect(params('/files/*path', '/files/a\\b')).toBeUndefined();
  });

  it('refuses malformed escapes, empty and dot segments', () => {
    for (const path of ['/files/%', '/files/%zz', '/files/%C3', '/files/a//b', '/files//a', '//files/a', '/files/..', '/files/../a', '/files/%2e%2e/a', '/files/%2E/a', '/files/a/.']) {
      expect(params('/files/*path', path), path).toBeUndefined();
      expect(params('/*path', path), path).toBeUndefined();
    }
    expect(params('/posts/:slug', '/posts/%2e%2e')).toBeUndefined();
    expect(params('/posts/:slug.md', '/posts/...md')).toBeUndefined();
  });

  it('takes a path only: no query, fragment, relative path or other type', () => {
    for (const path of ['/about?x=1', '/about#x', 'about', '', 'https://example.com/about']) expect(params('/about', path)).toBeUndefined();
    expect(params('/posts/:slug', '/posts/a?b')).toBeUndefined();
    expect(params('/posts/:slug', '/posts/a%3Fb%23c')).toEqual({ slug: 'a?b#c' });
    expect(matchPath('/', undefined as unknown as string)).toBeUndefined();
  });

  it('is the inverse of href', () => {
    for (const value of ['a', 'a b', 'olá ✓', '100%', 'a?b#c', 'a&b=c', '%2F', '%C3%A1', 'a+b', '...']) {
      expect(params('/posts/:slug', href('/posts/:slug', { slug: value }))).toEqual({ slug: value });
      expect(params('/docs/:slug.md', href('/docs/:slug.md', { slug: value }))).toEqual({ slug: value });
      expect(params('/files/*path', href('/files/*path', { path: `x/${value}` }))).toEqual({ path: `x/${value}` });
    }
    expect(params('/users/:$a_1/:b2', href('/users/:$a_1/:b2', { $a_1: 'x', b2: 'y' }))).toEqual({ $a_1: 'x', b2: 'y' });
  });

  it('refuses an invalid pattern, naming it', () => {
    const cases: readonly (readonly [string, string])[] = [
      ['posts', 'must start with "/"'],
      ['', 'must start with "/"'],
      ['/a?b', 'must be a path'],
      ['/a#b', 'must be a path'],
      ['/a\\b', 'must be a path'],
      ['//a', 'has an empty segment'],
      ['/a//b', 'has an empty segment'],
      ['//', 'has an empty segment'],
      ['/a/../b', 'has a ".." segment'],
      ['/a/./b', 'has a "." segment'],
      ['/*path/edit', 'has a wildcard before the last segment'],
      ['/files/*', 'is not a whole segment with a name'],
      ['/files/x*path', 'is not a whole segment with a name'],
      ['/:a-:b', 'has two parameters in one segment'],
      ['/:id/x/:id', 'uses the parameter "id" twice'],
      ['/:id/*id', 'uses the parameter "id" twice'],
      ['/:__proto__', 'uses the reserved name'],
      ['/\ud800', 'is not well-formed text'],
    ];
    for (const [pattern, message] of cases) {
      const run = (): unknown => matchPath(pattern, '/x');
      expect(run, pattern).toThrow(TypeError);
      expect(run, pattern).toThrow(`pages: route pattern ${JSON.stringify(pattern)}`);
      expect(run, pattern).toThrow(message);
    }
    expect(() => matchPath(7 as unknown as string, '/x')).toThrow('must start with "/"');
  });

  it('types the parameters from the pattern', () => {
    const match = matchPath('/users/:id/posts/:post', '/users/7/posts/a');
    expectTypeOf(match!.params).toEqualTypeOf<{ readonly id: string; readonly post: string }>();
    expectTypeOf(matchPath('/a' as string, '/a')!.params).toEqualTypeOf<Readonly<Record<string, string>>>();
  });
});

describe('matchRoutes', () => {
  const patterns = ['/*rest', '/posts/*path', '/posts/:slug', '/posts/:slug.md', '/posts/:slug.pt.md', '/posts/x-:slug', '/posts/new', '/posts', '/', '/:a/new/c'];

  it('ranks static text, parameter, wildcard, whatever the order of the list', () => {
    for (const list of [patterns, [...patterns].reverse()]) {
      expect(pick(list, '/')).toBe('/');
      expect(pick(list, '/posts')).toBe('/posts');
      expect(pick(list, '/posts/new')).toBe('/posts/new');
      expect(pick(list, '/posts/old')).toBe('/posts/:slug');
      expect(pick(list, '/posts/a.md')).toBe('/posts/:slug.md');
      expect(pick(list, '/posts/a.pt.md')).toBe('/posts/:slug.pt.md');
      expect(pick(list, '/posts/x-a')).toBe('/posts/x-:slug');
      expect(pick(list, '/posts/a/b')).toBe('/posts/*path');
      // The first segment decides, and a more specific branch that fails is left behind.
      expect(pick(list, '/posts/new/c')).toBe('/posts/*path');
      expect(pick(list, '/x/new/c')).toBe('/:a/new/c');
      expect(pick(list, '/x/y')).toBe('/*rest');
    }
  });

  it('gives back the route object, the pattern and the parameters', () => {
    const route = { pattern: '/posts/:slug', name: 'post' };
    const match = matchRoutes([{ pattern: '/', name: 'home' }, route], '/posts/a');
    expect(match).toEqual({ route, pattern: '/posts/:slug', params: { slug: 'a' } });
    expect(match?.route).toBe(route);
    expect(matchRoutes([route], '/nothing')).toBeUndefined();
    expect(matchRoutes([], '/')).toBeUndefined();
  });

  it('refuses two patterns with the same addresses, even when none is asked for', () => {
    expect(() => pick(['/posts/:slug', '/posts/:id'], '/')).toThrow('pages: routes "/posts/:slug" and "/posts/:id" serve the same addresses');
    expect(() => pick(['/a', '/a/'], '/')).toThrow(TypeError);
    expect(() => pick(['/olá', '/ol%C3%A1'], '/')).toThrow(TypeError);
    expect(() => pick(['/ok', 'bad'], '/ok')).toThrow('pages: route pattern "bad"');
  });

  it('picks the same page and parameters as the server', async () => {
    const files: Readonly<Record<string, string>> = {
      '/': 'index',
      '/posts/new': 'posts/new',
      '/posts/:slug': 'posts/[slug]',
      '/posts/:slug.md': 'posts/[slug].md',
      '/posts/:slug/edit': 'posts/[slug]/edit',
      '/files/*path': 'files/[...path]',
    };
    const page = (pattern: string) =>
      definePage({
        access: 'public',
        title: 'x',
        props: { '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value: value as { text: string } }), jsonSchema: { output: () => ({ type: 'object', properties: { text: { type: 'string' } } }) } } } as never,
        load: (ctx) => ({ text: JSON.stringify([pattern, ctx.params]) }) as never,
        component: (props: { text?: string }) => h('p', { 'data-found': encodeURIComponent(props.text ?? '') }),
      });
    const pages = Object.fromEntries(Object.entries(files).map(([pattern, file]) => [`/pages/${file}.tsx`, { default: page(pattern) }]));
    const app = createApp().register(createPages({ pages }));
    const routes = Object.keys(files).map((pattern) => ({ pattern }));
    const paths = ['/', '/posts/new', '/posts/a', '/posts/ol%C3%A1%20b', '/posts/a%252Fb', '/posts/a.md', '/posts/a.txt', '/posts/new/edit', '/files/a/b%20c', '/files/a%2Fb', '/files', '/nothing', '/posts/a/b/c'];
    for (const path of paths) {
      const response = await app.fetch(new Request('http://localhost' + path, { headers: { accept: 'text/html' } }));
      const found = /data-found="([^"]*)"/.exec(await response.text())?.[1];
      const match = matchRoutes(routes, path);
      expect(match === undefined ? undefined : [match.pattern, match.params], path).toEqual(found === undefined ? undefined : JSON.parse(decodeURIComponent(found)));
    }
  });
});

describe('parseRouteUrl', () => {
  it('splits and normalizes an address', () => {
    const parsed = parseRouteUrl('/posts/olá mundo?q=ch%C3%A1+verde&tag=a&tag=b&empty=#topo é');
    expect(parsed.pathname).toBe('/posts/ol%C3%A1%20mundo');
    expect(parsed.query).toEqual({ q: 'chá verde', tag: 'a', empty: '' });
    expect(parsed.searchParams.getAll('tag')).toEqual(['a', 'b']);
    expect(parsed.hash).toBe('#topo%20%C3%A9');
    expect(parsed.url).toBe('/posts/ol%C3%A1%20mundo?q=ch%C3%A1+verde&tag=a&tag=b&empty=#topo%20%C3%A9');
    expect(parseRouteUrl('/a/../b').url).toBe('/b');
    expect(parseRouteUrl('/go?to=//x\\y').query).toEqual({ to: '//x\\y' });
  });

  it('has only the keys of the address', () => {
    const { query } = parseRouteUrl('/?__proto__=x');
    expect(query['__proto__']).toBe('x');
    expect(query['constructor']).toBeUndefined();
  });

  it('refuses everything that is not a path of the site', () => {
    const outside = ['//host/a', '/\\host', '/\t/host', '/\n/host', '\t/a', ' /a', '/a\u0000', '/.//host', '/a/..//host', 'https://example.com/', 'javascript:alert(1)', 'mailto:a@example.com', 'posts', './a', '?q=1', '#top', ''];
    for (const to of outside) {
      expect(() => parseRouteUrl(to), JSON.stringify(to)).toThrow(TypeError);
      expect(() => parseRouteUrl(to)).toThrow('is not an address of this site');
    }
    expect(() => parseRouteUrl(undefined as unknown as string)).toThrow(TypeError);
  });
});

import { describe, expect, it } from 'vitest';
import { compareRoutes, fileToPattern, fileToRoute, matchRoute, pageRoutes } from '../routes.js';

describe('fileToPattern', () => {
  it.each([
    ['index.tsx', '/'],
    ['admin/index.ts', '/admin'],
    ['users/[id].tsx', '/users/:id'],
    ['docs/[...path].tsx', '/docs/*path'],
    ['(marketing)/about.tsx', '/about'],
    ['(marketing)/index.tsx', '/'],
    ['_components/card.tsx', undefined],
    ['nested/_parts/thing.tsx', undefined],
    ['logo.svg', undefined],
  ] as const)('maps %s to %s', (file, pattern) => {
    expect(fileToPattern(file)).toBe(pattern);
  });

  it('keeps a literal prefix or suffix in the URL shape but not in the router pattern', () => {
    expect(fileToRoute('users/pre-[id].tsx')).toMatchObject({
      pattern: '/users/:id',
      urlPattern: '/users/pre-:id',
      affixes: [{ name: 'id', prefix: 'pre-', suffix: '' }],
    });
    expect(fileToRoute('ui/docs/[slug].pt-BR.md.tsx')).toMatchObject({
      pattern: '/ui/docs/:slug',
      urlPattern: '/ui/docs/:slug.pt-BR.md',
      affixes: [{ name: 'slug', prefix: '', suffix: '.pt-BR.md' }],
    });
    expect(fileToRoute('og-[id].png.tsx')).toMatchObject({
      pattern: '/:id',
      urlPattern: '/og-:id.png',
      affixes: [{ name: 'id', prefix: 'og-', suffix: '.png' }],
    });
  });

  it('rejects a wildcard before the final segment', () => {
    expect(() => fileToPattern('files/[...path]/index.tsx')).toThrow(/wildcard.*before the last segment/);
  });

  it('rejects invalid parameter names', () => {
    expect(() => fileToPattern('users/[bad-name].tsx')).toThrow(/parameter name/);
  });

  it('rejects two parameters in one segment', () => {
    expect(() => fileToPattern('users/[team]-[id].tsx')).toThrow(/two parameters in one segment/);
    expect(() => fileToPattern('users/[team][id].tsx')).toThrow(/two parameters in one segment/);
  });

  it('rejects a wildcard mixed with literal text', () => {
    expect(() => fileToPattern('files/[...path].md.tsx')).toThrow(/mixes text and a wildcard/);
    expect(() => fileToPattern('files/pre-[...path].tsx')).toThrow(/mixes text and a wildcard/);
  });

  it('rejects unmatched brackets', () => {
    expect(() => fileToPattern('users/[id.tsx')).toThrow(/unmatched/);
    expect(() => fileToPattern('users/id].tsx')).toThrow(/unmatched/);
  });
});

describe('pageRoutes', () => {
  it('orders static routes before params and wildcards', () => {
    const routes = pageRoutes(
      [
        '/app/pages/docs/[...path].tsx',
        '/app/pages/users/[id].tsx',
        '/app/pages/users/new.tsx',
        '/app/pages/index.tsx',
        '/app/pages/about.tsx',
      ],
      '/pages/',
    );

    expect(routes.map(({ pattern }) => pattern)).toEqual(['/', '/about', '/users/new', '/users/:id', '/docs/*path']);
  });

  it('orders suffix routes from most to least specific, with the bare parameter last', () => {
    const routes = pageRoutes(
      ['/app/pages/docs/[slug].tsx', '/app/pages/docs/[slug].md.tsx', '/app/pages/docs/[slug].pt-BR.md.tsx'],
      '/pages/',
    );

    expect(routes.map(({ urlPattern }) => urlPattern)).toEqual([
      '/docs/:slug.pt-BR.md',
      '/docs/:slug.md',
      '/docs/:slug',
    ]);
    const [pt, md] = routes;
    if (pt === undefined || md === undefined) throw new Error('missing routes');
    expect(compareRoutes(pt, md)).toBeLessThan(0);
    expect(compareRoutes(md, pt)).toBeGreaterThan(0);
  });

  it('allows the same router pattern with different literal affixes', () => {
    const routes = pageRoutes(['/app/pages/docs/[slug].md.tsx', '/app/pages/docs/[slug].tsx'], '/pages/');

    expect(routes.map(({ urlPattern }) => urlPattern)).toEqual(['/docs/:slug.md', '/docs/:slug']);
  });

  it('rejects duplicate URL shapes with different parameter names', () => {
    expect(() =>
      pageRoutes(['/app/pages/users/[id].tsx', '/app/pages/users/[slug].tsx'], '/pages/'),
    ).toThrow(/users\/\[slug\].*users\/\[id\].*both serve \/users\/:slug/);
    expect(() =>
      pageRoutes(['/app/pages/docs/[id].md.tsx', '/app/pages/docs/[slug].md.tsx'], '/pages/'),
    ).toThrow(/docs\/\[slug\].*docs\/\[id\].*both serve \/docs\/:slug/);
  });
});

describe('matchRoute', () => {
  it('removes the literal affixes and rejects values without them', () => {
    const routes = pageRoutes(
      ['/app/pages/docs/[slug].tsx', '/app/pages/docs/[slug].md.tsx', '/app/pages/docs/[slug].pt-BR.md.tsx'],
      '/pages/',
    );
    const pt = routes[0];
    const md = routes[1];
    const bare = routes[2];
    if (pt === undefined || md === undefined || bare === undefined) throw new Error('missing routes');

    expect(matchRoute(md, { slug: 'hello.md' })).toEqual({ slug: 'hello' });
    expect(matchRoute(pt, { slug: 'hello.pt-BR.md' })).toEqual({ slug: 'hello' });
    expect(matchRoute(bare, { slug: 'hello' })).toEqual({ slug: 'hello' });
    expect(matchRoute(md, { slug: 'hello' })).toBeUndefined();
    expect(matchRoute(bare, { slug: '.md' })).toEqual({ slug: '.md' });
    expect(matchRoute(md, { slug: 'a/b.md' })).toBeUndefined();
    expect(matchRoute(md, { slug: 'a\\b.md' })).toBeUndefined();
  });
});

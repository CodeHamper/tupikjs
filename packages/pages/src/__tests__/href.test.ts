import { describe, expect, expectTypeOf, it } from 'vitest';
import { fillPattern, href, localePath } from '../index.js';
import type { HrefPattern, I18nOptions, PatternParams, RegisteredRoutes } from '../index.js';
import type { HrefOf, HrefPatternOf } from '../href.js';
import { fileToRoute } from '../routes.js';

describe('href', () => {
  it('fills a pattern the way the router reads it', () => {
    expect(href('/')).toBe('/');
    expect(href('/about')).toBe('/about');
    expect(href('/blog/:slug', { slug: 'olá mundo' })).toBe('/blog/ol%C3%A1%20mundo');
    expect(href('/users/:id/posts/:post', { id: '7', post: 'a/b' })).toBe('/users/7/posts/a%2Fb');
    expect(href('/docs/*path', { path: 'guide/get started' })).toBe('/docs/guide/get%20started');
    expect(href('/docs/:slug.md', { slug: 'intro' })).toBe('/docs/intro.md');
    expect(href('/og-:id.png', { id: 'home' })).toBe('/og-home.png');
  });

  it('gives the same address as fillPattern for the pattern of a page file', () => {
    const params = { id: '7', slug: 'a b', path: 'x/y z' };
    for (const file of ['index.tsx', 'users/[id].tsx', 'docs/[...path].tsx', 'docs/[slug].pt-BR.md.tsx', '(shop)/og-[id].png.tsx']) {
      const pattern: string = fileToRoute(file)?.urlPattern ?? '';
      expect(href(pattern, params)).toBe(fillPattern(pattern, params));
    }
  });

  it('refuses a missing, empty or dot parameter, naming href', () => {
    const loose: string = '/users/:id';
    expect(() => href(loose)).toThrow('pages: href of /users/:id is missing "id"');
    expect(() => href(loose, { id: '' })).toThrow('pages: href of /users/:id is missing "id"');
    expect(() => href('/users/:id', { id: '..' })).toThrow('pages: href of /users/:id refuses "id" set to ".."');
  });

  it('leaves the messages of fillPattern as they were', () => {
    expect(() => fillPattern('/users/:id', {})).toThrow('pages: prerender of /users/:id is missing "id"');
    expect(() => fillPattern('/users/:id', { id: '.' })).toThrow('pages: prerender of /users/:id refuses "id" set to "."');
  });

  it('composes with localePath: the pattern has no locale, the locale is a prefix', () => {
    const i18n: I18nOptions = { locales: ['en', 'pt'], defaultLocale: 'en' };
    expect(localePath(href('/blog/:slug', { slug: 'ola' }), 'pt', i18n)).toBe('/pt/blog/ola');
    expect(localePath(href('/blog/:slug', { slug: 'ola' }), 'en', i18n)).toBe('/blog/ola');
  });
});

describe('href types', () => {
  it('reads the parameter names out of a literal pattern', () => {
    expectTypeOf<PatternParams<'/'>>().toEqualTypeOf<Record<never, never>>();
    expectTypeOf<PatternParams<'/about'>>().toEqualTypeOf<Record<never, never>>();
    expectTypeOf<PatternParams<'/blog/:slug'>>().toEqualTypeOf<{ readonly slug: string }>();
    expectTypeOf<PatternParams<'/users/:id/posts/:post'>>().toEqualTypeOf<{ readonly id: string; readonly post: string }>();
    expectTypeOf<PatternParams<'/docs/*path'>>().toEqualTypeOf<{ readonly path: string }>();
    expectTypeOf<PatternParams<'/docs/:slug.pt-BR.md'>>().toEqualTypeOf<{ readonly slug: string }>();
    expectTypeOf<PatternParams<'/og-:id.png'>>().toEqualTypeOf<{ readonly id: string }>();
    expectTypeOf<PatternParams<'/:$a_1/:b2'>>().toEqualTypeOf<{ readonly $a_1: string; readonly b2: string }>();
    // The same name twice is one key, filled in both places.
    expectTypeOf<PatternParams<'/a/:id/b/:id'>>().toEqualTypeOf<{ readonly id: string }>();
    // A colon that starts no name is text, as in the router.
    expectTypeOf<PatternParams<'/a:1/b:'>>().toEqualTypeOf<Record<never, never>>();
    // A pattern that is not a literal gives up on the names.
    expectTypeOf<PatternParams<string>>().toEqualTypeOf<Readonly<Record<string, string>>>();
  });

  it('survives a long pattern', () => {
    type Long = '/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/cccccccccccccccccccccccccccccccccccccccc/:first_parameter_with_a_long_name/dddddddddddddddddddddddddddddddddddddddd/*rest_of_the_path';
    expectTypeOf<PatternParams<Long>>().toEqualTypeOf<{ readonly first_parameter_with_a_long_name: string; readonly rest_of_the_path: string }>();
  });

  it('refuses a missing, extra or misspelled parameter at compile time', () => {
    const check = (): void => {
      href('/blog/:slug', { slug: 'a' });
      href('/about');
      href('/about', {});
      // @ts-expect-error the pattern needs `slug`
      href('/blog/:slug');
      // @ts-expect-error the pattern needs `slug`
      href('/blog/:slug', {});
      // @ts-expect-error `id` is not a parameter of the pattern
      href('/blog/:slug', { slug: 'a', id: 'b' });
      // @ts-expect-error `slgu` is not `slug`
      href('/blog/:slug', { slgu: 'a' });
      // @ts-expect-error a parameter is a string
      href('/blog/:slug', { slug: 7 });
      // @ts-expect-error a pattern without parameters takes none
      href('/about', { slug: 'a' });
      // @ts-expect-error both parameters are needed
      href('/users/:id/posts/:post', { id: '7' });
    };
    expect(check).toBeTypeOf('function');
  });

  it('takes any string until the routes are registered, and only the registered ones after', () => {
    expectTypeOf<keyof RegisteredRoutes>().toEqualTypeOf<never>();
    expectTypeOf<HrefPattern>().toEqualTypeOf<string>();
    expectTypeOf<HrefPatternOf<{ '/': Record<never, never>; '/blog/:slug': { slug: string } }>>().toEqualTypeOf<'/' | '/blog/:slug'>();
  });

  it('checks each registered route against its own parameters, not against those of the whole union', () => {
    interface Routes {
      readonly '/': Record<never, never>;
      readonly '/blog/:slug': { readonly slug: string };
      readonly '/docs/*path': { readonly path: string };
    }
    const typed = href as HrefOf<Routes>;
    expect(typed('/')).toBe('/');
    expect(typed('/blog/:slug', { slug: 'a' })).toBe('/blog/a');
    expect(typed('/docs/*path', { path: 'a/b' })).toBe('/docs/a/b');
    const check = (): void => {
      // @ts-expect-error not a route of the app
      typed('/blgo/:slug', { slug: 'a' });
      // @ts-expect-error the route needs `slug`
      typed('/blog/:slug');
      // @ts-expect-error `path` belongs to another route
      typed('/blog/:slug', { path: 'a' });
      // @ts-expect-error `x` is not a parameter of the route
      typed('/docs/*path', { path: 'a', x: 'b' });
      // @ts-expect-error a string that is not a literal may be any address
      typed('/blog' as string);
    };
    expect(check).toBeTypeOf('function');
  });
});

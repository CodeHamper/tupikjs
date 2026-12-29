// @vitest-environment jsdom
import { h } from 'preact';
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { ErrorBoundary, Router } from '../router.js';
import type { NavigationEndDetail, NavigationStartDetail, RouteDefinition, RouteErrorProps, RouteMeta, RouteProps, RouterProps } from '../router.js';
import { mountRoute } from '../testing.js';
import { app, go, mount, screen, settle, setupRouterTests, text, travel } from './router-fixture.js';

setupRouterTests();

const META_SELECTOR = 'meta[name="description"], meta[name="robots"], link[rel="canonical"]';

beforeEach(() => {
  for (const element of document.head.querySelectorAll(META_SELECTOR)) element.remove();
});

/** `undefined` when the element is missing, `null` when it has no attribute. */
function content(name: string): string | null | undefined {
  const element = document.head.querySelector(`meta[name="${name}"]`);
  return element === null ? undefined : element.getAttribute('content');
}

function canonical(): string | null | undefined {
  const element = document.head.querySelector('link[rel="canonical"]');
  return element === null ? undefined : element.getAttribute('href');
}

function count(selector: string): number {
  return document.head.querySelectorAll(selector).length;
}

function appendHead(html: string): Element {
  const element = new DOMParser().parseFromString(html, 'text/html').head.firstElementChild;
  if (element === null) throw new Error('expected an element');
  document.head.appendChild(element);
  return element;
}

const Home = screen('Home');
const Post = screen('Post');
const Bare = screen('Bare');
const Failed = ({ error, reset }: RouteErrorProps) => h('div', { role: 'alert' }, String(error), h('button', { onClick: reset }, 'Retry'));

describe('route meta in the document head', () => {
  it('applies description, robots and canonical, updating the same elements on navigation', async () => {
    const routes: RouteDefinition[] = [
      {
        pattern: '/',
        component: Home,
        meta: { description: 'Home page', robots: 'index, follow', canonical: 'https://example.com/' },
      },
      {
        pattern: '/post/:slug',
        component: Post,
        title: 'Post',
        meta: { description: 'A post', robots: 'noindex', canonical: '/post/olá' },
      },
    ];
    mount('/', routes);
    expect(content('description')).toBe('Home page');
    expect(content('robots')).toBe('index, follow');
    expect(canonical()).toBe('https://example.com/');
    expect(count('meta[name="description"]')).toBe(1);
    expect(count('meta[name="robots"]')).toBe(1);
    expect(count('link[rel="canonical"]')).toBe(1);
    const description = document.head.querySelector('meta[name="description"]');
    const robots = document.head.querySelector('meta[name="robots"]');
    const link = document.head.querySelector('link[rel="canonical"]');

    await go('/post/olá');
    expect(content('description')).toBe('A post');
    expect(content('robots')).toBe('noindex');
    expect(canonical()).toBe('/post/olá');
    expect(document.title).toBe('Post');
    expect(count('meta[name="description"]')).toBe(1);
    expect(count('meta[name="robots"]')).toBe(1);
    expect(count('link[rel="canonical"]')).toBe(1);
    expect(document.head.querySelector('meta[name="description"]')).toBe(description);
    expect(document.head.querySelector('meta[name="robots"]')).toBe(robots);
    expect(document.head.querySelector('link[rel="canonical"]')).toBe(link);
  });

  it('calls a meta function with the props of the route', async () => {
    const meta = vi.fn(
      ({ params, query }: RouteProps) => ({
        description: `Post ${params['slug'] ?? ''}`,
        canonical: `/posts/${params['slug'] ?? ''}?page=${query['page'] ?? '1'}`,
        ...(query['hide'] === '1' ? {} : { robots: 'index' }),
      }),
    );
    const routes: RouteDefinition[] = [{ pattern: '/posts/:slug', component: Post, meta }];
    mount('/posts/olá?page=2', routes);
    expect(meta).toHaveBeenCalled();
    const props = meta.mock.calls[0]?.[0];
    expect(props?.params).toEqual({ slug: 'olá' });
    expect(props?.query).toEqual({ page: '2' });
    expect(props?.pathname).toBe('/posts/ol%C3%A1');
    expect(content('description')).toBe('Post olá');
    expect(content('robots')).toBe('index');
    expect(canonical()).toBe('/posts/olá?page=2');

    await go('/posts/olá?page=3&hide=1');
    expect(content('description')).toBe('Post olá');
    expect(content('robots')).toBeUndefined();
    expect(canonical()).toBe('/posts/olá?page=3');
    expect(meta.mock.calls.at(-1)?.[0].query).toEqual({ page: '3', hide: '1' });
  });

  it('uses the metadata of the destination on push, replace, back and forward, without leaking', async () => {
    const routes: RouteDefinition[] = [
      { pattern: '/', component: Home, title: 'Home', meta: { description: 'Home page', robots: 'index', canonical: '/home' } },
      { pattern: '/post/:slug', component: Post, title: 'Post', meta: { description: 'Post page', canonical: '/post/olá' } },
      { pattern: '/bare', component: Bare, title: 'Bare' },
    ];
    mount('/', routes);
    await go('/post/olá');
    expect(content('description')).toBe('Post page');
    expect(content('robots')).toBeUndefined();
    expect(canonical()).toBe('/post/olá');
    expect(document.title).toBe('Post');

    await go('/bare');
    expect(content('description')).toBeUndefined();
    expect(content('robots')).toBeUndefined();
    expect(canonical()).toBeUndefined();
    expect(document.title).toBe('Bare');

    await travel(-1);
    expect(content('description')).toBe('Post page');
    expect(content('robots')).toBeUndefined();
    expect(canonical()).toBe('/post/olá');
    expect(document.title).toBe('Post');

    await travel(-1);
    expect(content('description')).toBe('Home page');
    expect(content('robots')).toBe('index');
    expect(canonical()).toBe('/home');
    expect(document.title).toBe('Home');

    await travel(2);
    expect(content('description')).toBeUndefined();
    expect(content('robots')).toBeUndefined();
    expect(canonical()).toBeUndefined();
    expect(document.title).toBe('Bare');

    await go('/post/olá', { replace: true });
    expect(content('description')).toBe('Post page');
    expect(content('robots')).toBeUndefined();
    expect(canonical()).toBe('/post/olá');
    await go('/bare', { replace: true });
    expect(content('description')).toBeUndefined();
    expect(content('robots')).toBeUndefined();
    expect(canonical()).toBeUndefined();
  });

  it('restores preexisting elements and removes the ones it created on a route without meta and at unmount', async () => {
    const description = appendHead('<meta name="description" content="Original description" data-keep="yes">');
    const link = appendHead('<link rel="canonical" href="/old">');
    const viewport = appendHead('<meta name="viewport" content="width=device-width">');
    const icon = appendHead('<link rel="icon" href="/favicon.ico">');
    const style = appendHead('<style id="app-style">body { color: red; }</style>');
    const kept = [viewport.outerHTML, icon.outerHTML, style.outerHTML];
    const routes: RouteDefinition[] = [
      { pattern: '/', component: Home, title: 'Home', meta: { description: 'Route description', robots: 'noindex', canonical: '/route' } },
      { pattern: '/bare', component: Bare, title: 'Bare' },
    ];
    mount('/', routes);
    expect(content('description')).toBe('Route description');
    expect(content('robots')).toBe('noindex');
    expect(canonical()).toBe('/route');
    expect(document.head.querySelector('meta[name="description"]')).toBe(description);
    expect(document.head.querySelector('link[rel="canonical"]')).toBe(link);
    expect(count('meta[name="robots"]')).toBe(1);

    await go('/bare');
    expect(content('description')).toBe('Original description');
    expect(document.head.querySelector('meta[name="description"]')).toBe(description);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('data-keep')).toBe('yes');
    expect(canonical()).toBe('/old');
    expect(document.head.querySelector('link[rel="canonical"]')).toBe(link);
    expect(content('robots')).toBeUndefined();
    expect(document.title).toBe('Bare');

    await go('/');
    expect(content('description')).toBe('Route description');
    expect(content('robots')).toBe('noindex');
    expect(canonical()).toBe('/route');
    app.page?.unmount();
    expect(content('description')).toBe('Original description');
    expect(document.head.querySelector('meta[name="description"]')).toBe(description);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('data-keep')).toBe('yes');
    expect(canonical()).toBe('/old');
    expect(document.head.querySelector('link[rel="canonical"]')).toBe(link);
    expect(content('robots')).toBeUndefined();
    expect(document.title).toBe('Before');
    expect([viewport.outerHTML, icon.outerHTML, style.outerHTML]).toEqual(kept);
  });

  it('leaves the head as it was when a route without meta is mounted and unmounted', () => {
    const description = appendHead('<meta name="description" content="Original description">');
    const viewport = appendHead('<meta name="viewport" content="width=device-width">');
    const kept = viewport.outerHTML;
    mount('/bare', [{ pattern: '/bare', component: Bare }]);
    expect(content('description')).toBe('Original description');
    expect(document.head.querySelector('meta[name="description"]')).toBe(description);
    expect(document.head.querySelector('meta[name="viewport"]')?.outerHTML).toBe(kept);
    expect(document.title).toBe('Before');
    app.page?.unmount();
    expect(content('description')).toBe('Original description');
    expect(document.head.querySelector('meta[name="description"]')).toBe(description);
    expect(document.head.querySelector('meta[name="viewport"]')?.outerHTML).toBe(kept);
  });

  it('removes an attribute that was not there before the Router on an element that existed', async () => {
    const description = appendHead('<meta name="description" data-keep="yes">');
    const link = appendHead('<link rel="canonical" data-keep="yes">');
    const routes: RouteDefinition[] = [
      { pattern: '/', component: Home, meta: { description: 'Route description', canonical: '/route' } },
      { pattern: '/bare', component: Bare },
    ];
    mount('/', routes);
    expect(content('description')).toBe('Route description');
    expect(canonical()).toBe('/route');
    await go('/bare');
    expect(content('description')).toBeNull();
    expect(canonical()).toBeNull();
    expect(document.head.querySelector('meta[name="description"]')).toBe(description);
    expect(document.head.querySelector('link[rel="canonical"]')).toBe(link);
    expect(description.getAttribute('data-keep')).toBe('yes');
    expect(link.getAttribute('data-keep')).toBe('yes');
  });

  it('treats an empty string as a value', async () => {
    const routes: RouteDefinition[] = [
      { pattern: '/', component: Home, meta: { description: 'Home page', robots: 'index', canonical: '/home' } },
      { pattern: '/empty', component: Bare, meta: { description: '', robots: '', canonical: '' } },
      { pattern: '/bare', component: Bare },
    ];
    mount('/', routes);
    await go('/empty');
    expect(content('description')).toBe('');
    expect(content('robots')).toBe('');
    expect(canonical()).toBe('');
    expect(count('meta[name="description"]')).toBe(1);
    expect(count('meta[name="robots"]')).toBe(1);
    expect(count('link[rel="canonical"]')).toBe(1);
    await go('/bare');
    expect(content('description')).toBeUndefined();
    expect(content('robots')).toBeUndefined();
    expect(canonical()).toBeUndefined();
  });

  it('sets metadata as attributes without interpreting HTML', () => {
    const descriptionValue = 'A & B <script>window.hacked = true</script> "quoted"';
    const canonicalValue = '/a?x=<b>&y="z"';
    mount('/html', [
      {
        pattern: '/html',
        component: Home,
        meta: { description: descriptionValue, robots: 'none', canonical: canonicalValue },
      },
    ]);
    expect(content('description')).toBe(descriptionValue);
    expect(canonical()).toBe(canonicalValue);
    expect(document.head.querySelector('script')).toBeNull();
    expect(document.head.querySelector('meta[name="description"]')?.children).toHaveLength(0);
  });

  it('does not touch other head elements or attributes outside the metadata', async () => {
    const viewport = appendHead('<meta name="viewport" content="width=device-width, initial-scale=1">');
    const icon = appendHead('<link rel="icon" href="/favicon.ico" type="image/x-icon">');
    const style = appendHead('<style data-style="keep">h1 { color: blue; }</style>');
    const body = document.body.appendChild(document.createElement('div'));
    body.setAttribute('data-keep', 'yes');
    body.style.color = 'green';
    const kept = [viewport.outerHTML, icon.outerHTML, style.outerHTML, body.outerHTML];
    const routes: RouteDefinition[] = [
      { pattern: '/', component: Home, meta: { description: 'Home page' } },
      { pattern: '/post', component: Post, meta: { robots: 'noindex' } },
      { pattern: '/bare', component: Bare },
    ];
    mount('/', routes);
    await go('/post');
    await go('/bare');
    await go('/');
    expect([viewport.outerHTML, icon.outerHTML, style.outerHTML, body.outerHTML]).toEqual(kept);
    app.page?.unmount();
    expect([viewport.outerHTML, icon.outerHTML, style.outerHTML, body.outerHTML]).toEqual(kept);
  });

  it('treats a meta function that throws as a render error and keeps the previous head', async () => {
    let broken = true;
    const onError = vi.fn();
    const events: (({ type: 'start' } & NavigationStartDetail) | ({ type: 'end' } & NavigationEndDetail))[] = [];
    const onStart = (event: WindowEventMap['tk:navigation-start']): void => void events.push({ type: 'start', ...event.detail });
    const onEnd = (event: WindowEventMap['tk:navigation-end']): void => void events.push({ type: 'end', ...event.detail });
    window.addEventListener('tk:navigation-start', onStart);
    window.addEventListener('tk:navigation-end', onEnd);
    try {
      const routes: RouteDefinition[] = [
        {
          pattern: '/',
          component: Home,
          title: 'Home',
          meta: { description: 'Home description', robots: 'index', canonical: '/home' },
        },
        {
          pattern: '/boom',
          component: Post,
          title: 'Boom title',
          meta: () => {
            if (broken) throw new Error('meta failed');
            return { description: 'Boom description', canonical: '/boom' };
          },
        },
        {
          pattern: '/bad-title',
          component: Post,
          title: () => {
            throw new Error('title failed');
          },
          meta: { description: 'Partial description', robots: 'noindex', canonical: '/partial' },
        },
      ];
      mount('/', routes, { error: Failed, onError });
      expect(document.title).toBe('Home');
      expect(content('description')).toBe('Home description');
      expect(content('robots')).toBe('index');
      expect(canonical()).toBe('/home');
      expect(events).toEqual([]);

      await go('/boom');
      expect(events.map((event) => (event.type === 'start' ? `start ${event.to}` : `end ${event.to} ${event.status}`))).toEqual([
        'start /boom',
        'end /boom error',
      ]);
      expect(text()).toBe('Error: meta failedRetry');
      expect(onError.mock.calls).toEqual([[new Error('meta failed'), { pattern: '/boom', phase: 'render' }]]);
      expect(document.title).toBe('Home');
      expect(content('description')).toBe('Home description');
      expect(content('robots')).toBe('index');
      expect(canonical()).toBe('/home');

      broken = false;
      app.page?.container.querySelector('button')?.click();
      await settle();
      expect(text()).toBe('Post');
      expect(document.title).toBe('Boom title');
      expect(content('description')).toBe('Boom description');
      expect(content('robots')).toBeUndefined();
      expect(canonical()).toBe('/boom');
      expect(onError).toHaveBeenCalledTimes(1);
      expect(events).toHaveLength(2);

      await go('/bad-title');
      expect(events.map((event) => (event.type === 'start' ? `start ${event.to}` : `end ${event.to} ${event.status}`)).slice(2)).toEqual([
        'start /bad-title',
        'end /bad-title error',
      ]);
      expect(onError).toHaveBeenCalledTimes(2);
      expect(onError.mock.calls[1]).toEqual([new Error('title failed'), { pattern: '/bad-title', phase: 'render' }]);
      expect(text()).toBe('Error: title failedRetry');
      expect(document.title).toBe('Boom title');
      expect(content('description')).toBe('Boom description');
      expect(content('robots')).toBeUndefined();
      expect(canonical()).toBe('/boom');

      app.page?.unmount();
      expect(document.title).toBe('Before');
      expect(content('description')).toBeUndefined();
      expect(content('robots')).toBeUndefined();
      expect(canonical()).toBeUndefined();
    } finally {
      window.removeEventListener('tk:navigation-start', onStart);
      window.removeEventListener('tk:navigation-end', onEnd);
    }
  });

  it('sends a meta throw to the boundary above the Router and ends the navigation with error', async () => {
    const external = vi.fn();
    const events: string[] = [];
    const onEnd = (event: WindowEventMap['tk:navigation-end']): void => void events.push(`${event.detail.to} ${event.detail.status}`);
    window.addEventListener('tk:navigation-end', onEnd);
    try {
      const App = (props: RouterProps) => h(ErrorBoundary, { fallback: () => h('p', null, 'outside'), onError: external }, h(Router, props));
      const routes: RouteDefinition[] = [
        { pattern: '/', component: Home, title: 'Home', meta: { description: 'Home description', canonical: '/home' } },
        {
          pattern: '/boom',
          component: Post,
          title: 'Boom title',
          meta: () => {
            throw new Error('meta lost');
          },
        },
      ];
      const page = mountRoute<RouterProps>(App, { route: '/', props: { routes } });
      await go('/boom');
      expect(page.container.textContent).toBe('outside');
      expect(events).toEqual(['/boom error']);
      expect(external.mock.calls).toEqual([[new Error('meta lost'), { phase: 'render' }]]);
      // The Router left with the boundary: what it had applied goes back to what the document had before.
      expect(document.title).toBe('Before');
      expect(content('description')).toBeUndefined();
      expect(canonical()).toBeUndefined();
      page.unmount();
    } finally {
      window.removeEventListener('tk:navigation-end', onEnd);
    }
  });

  it('exports the RouteMeta type on the route definition', () => {
    expectTypeOf<RouteDefinition['meta']>().toEqualTypeOf<RouteMeta | ((match: RouteProps) => RouteMeta) | undefined>();
    const meta: RouteMeta = { description: 'A page', robots: 'index', canonical: 'https://example.com/a' };
    expect(meta.canonical).toBe('https://example.com/a');
  });
});

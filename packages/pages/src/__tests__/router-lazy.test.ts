// @vitest-environment jsdom
import { h } from 'preact';
import { describe, expect, it, vi } from 'vitest';
import { Link } from '../router.js';
import type { LinkProps, RouteDefinition, RouteErrorProps, RouteProps } from '../router.js';
import { app, controlled, find, go, Loading, mount, Probe, screen, settle, setupRouterTests, Shell, text, travel } from './router-fixture.js';

setupRouterTests();

const Home = screen('Home');
const home: RouteDefinition = { pattern: '/', component: Home, layouts: [Shell], title: 'Home' };
const Broken = ({ error, reset, pathname }: RouteErrorProps) => h('div', { role: 'alert' }, `${pathname}: ${String(error)}`, h('button', { onClick: reset }, 'Retry'));

describe('lazy routes', () => {
  it('load on the first visit, with the fallback inside the layouts, which stay mounted', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/posts/:slug', lazy: post.lazy, layouts: [Shell], title: 'Post' }], { loading: Loading });
    const shell = find('#shell');
    find<HTMLInputElement>('input').value = 'typed';
    expect(post.lazy).not.toHaveBeenCalled();
    await go('/posts/a');
    expect(text()).toBe('loading /posts/a');
    expect(document.title).toBe('Post');
    expect(find('#shell')).toBe(shell);
    await post.resolve(screen('Post'));
    expect(text()).toBe('Posta');
    expect(find('#shell')).toBe(shell);
    expect(find<HTMLInputElement>('input').value).toBe('typed');
    await go('/posts/b');
    expect(text()).toBe('Postb');
    expect(post.lazy).toHaveBeenCalledTimes(1);
  });

  it('prefer the fallback of the route, and render nothing without one', async () => {
    const a = controlled();
    const b = controlled();
    const routes: RouteDefinition[] = [
      { ...home },
      { pattern: '/a', lazy: a.lazy, layouts: [Shell], loading: () => h('i', null, 'own') },
      { pattern: '/b', lazy: b.lazy, layouts: [Shell] },
    ];
    mount('/', routes, { loading: Loading });
    await go('/a');
    expect(text()).toBe('own');
    app.page?.rerender({ routes });
    await go('/b');
    expect(find('#shell').innerHTML).toBe('<input>');
  });

  it('load on the first render too, and take a component without a module', async () => {
    mount('/direct', [{ pattern: '/direct', lazy: async () => screen('Direct') }], { loading: Loading });
    expect(text()).toBe('loading /direct');
    await settle();
    expect(text()).toBe('Direct');
  });

  it('render at once when already loaded', async () => {
    const post = controlled();
    const loading = vi.fn(Loading);
    mount('/', [home, { pattern: '/post', lazy: post.lazy }], { loading });
    await go('/post');
    await post.resolve(screen('Post'));
    await go('/');
    loading.mockClear();
    await go('/post');
    expect(text()).toBe('Post');
    await travel(-1);
    await travel(1);
    expect(text()).toBe('Post');
    expect(loading).not.toHaveBeenCalled();
    expect(post.lazy).toHaveBeenCalledTimes(1);
  });

  it('show only the last navigation, whatever the order they load in', async () => {
    const b = controlled();
    const c = controlled();
    const onError = vi.fn();
    mount('/', [home, { pattern: '/b', lazy: b.lazy, title: 'B' }, { pattern: '/c', lazy: c.lazy, title: 'C' }], { loading: Loading, onError });
    await go('/b');
    await go('/c');
    await b.resolve(screen('B'));
    expect(text()).toBe('loading /c');
    await c.resolve(screen('C'));
    expect(text()).toBe('C');
    expect(document.title).toBe('C');
    // What loaded too late is kept.
    await go('/b');
    expect(text()).toBe('B');
    expect(b.lazy).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it('do not touch the screen or the focus when an abandoned load ends', async () => {
    const slow = controlled();
    const onError = vi.fn();
    mount('/', [home, { pattern: '/slow', lazy: slow.lazy }, { pattern: '/other', component: screen('Other') }], { error: Broken, onError });
    await go('/slow');
    await go('/other');
    find('input')?.focus();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    await slow.reject(new Error('late'));
    expect(text()).toBe('Other');
    expect(focus).not.toHaveBeenCalled();
    // The collector still hears of it, once: a navigation asked for the screen.
    expect(onError.mock.calls).toEqual([[new Error('late'), { pattern: '/slow', phase: 'load' }]]);
    await go('/slow');
    expect(slow.lazy).toHaveBeenCalledTimes(2);
  });

  it('keep the error on show when an abandoned load fails after it', async () => {
    const slow = controlled();
    const post = controlled();
    mount('/', [home, { pattern: '/slow', lazy: slow.lazy }, { pattern: '/post', lazy: post.lazy }], { error: Broken });
    await go('/slow');
    await go('/post');
    await post.reject('mine');
    await slow.reject('not mine');
    expect(text()).toBe('/post: mineRetry');
    expect(post.lazy).toHaveBeenCalledTimes(1);
  });

  it('share one load between two addresses of the route', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/posts/:slug', lazy: post.lazy }], { loading: Loading });
    await go('/posts/a');
    await go('/posts/b');
    expect(text()).toBe('loading /posts/b');
    await post.resolve(screen('Post'));
    expect(text()).toBe('Postb');
    expect(post.lazy).toHaveBeenCalledTimes(1);
  });

  it('focus the title and scroll when the screen is ready, not the fallback', async () => {
    const post = controlled();
    const scrollTo = vi.mocked(window.scrollTo);
    mount('/', [home, { pattern: '/post', lazy: post.lazy, loading: () => h('h1', null, 'Loading') }]);
    await go('/post');
    expect(text()).toBe('Loading');
    expect(document.activeElement).toBe(document.body);
    expect(scrollTo).not.toHaveBeenCalled();
    await post.resolve(screen('Post'));
    const heading = find('h1');
    expect(heading.tagName).toBe('H1');
    expect(heading.textContent).toBe('Post');
    expect(document.activeElement).toBe(heading);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('focus the title of the screen when the path changes back from a lazy route still loading', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/post', lazy: post.lazy, layouts: [Shell], loading: () => h('h1', null, 'Loading') }]);
    expect(document.activeElement).toBe(document.body);
    await go('/post');
    expect(text()).toBe('Loading');
    expect(document.activeElement).toBe(document.body);
    await go('/');
    const heading = find('h1');
    expect(heading.tagName).toBe('H1');
    expect(heading.textContent).toBe('Home');
    expect(document.activeElement).toBe(heading);
    // A load abandoned on the way ends later and leaves the focus where it is.
    await post.resolve(screen('Post'));
    expect(text()).toBe('Home');
    expect(document.activeElement).toBe(heading);
  });

  it('focus the title when the hash changes while the lazy screen loads', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/post', lazy: post.lazy, loading: Loading }]);
    await go('/post');
    await go('/post#part');
    expect(text()).toBe('loading /post');
    expect(document.activeElement).toBe(document.body);
    await post.resolve(screen('Post'));
    const heading = find('h1');
    expect(heading.tagName).toBe('H1');
    expect(heading.textContent).toBe('Post');
    expect(document.activeElement).toBe(heading);
  });

  it('focus the title when the query changes while the lazy screen loads', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/post', lazy: post.lazy, loading: Loading }]);
    await go('/post');
    await go('/post?x=1');
    expect(text()).toBe('loading /post');
    expect(document.activeElement).toBe(document.body);
    await post.resolve(screen('Post'));
    const heading = find('h1');
    expect(heading.tagName).toBe('H1');
    expect(heading.textContent).toBe('Post');
    expect(document.activeElement).toBe(heading);
  });

  it('respect an explicit focus false while the lazy screen loads its address changes', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/post', lazy: post.lazy, loading: Loading }]);
    await go('/post');
    await go('/post?x=1', { focus: false });
    await post.resolve(screen('Post'));
    expect(text()).toBe('Post');
    expect(document.activeElement).toBe(document.body);
  });

  it('leave the focus alone with focusTitle false, also back from a loading lazy route', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/post', lazy: post.lazy, loading: () => h('h1', null, 'Loading') }], { focusTitle: false });
    await go('/post');
    await post.resolve(screen('Post'));
    expect(document.activeElement).toBe(document.body);
    await go('/');
    expect(document.activeElement).toBe(document.body);
  });

  it('keep the loaded screen mounted between addresses of the same route', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/posts/:slug', lazy: post.lazy, title: 'Post' }], { loading: Loading });
    await go('/posts/a');
    await post.resolve(screen('Post'));
    const heading = find('h1');
    await go('/posts/b');
    expect(find('h1')).toBe(heading);
    expect(text()).toBe('Postb');
    expect(post.lazy).toHaveBeenCalledTimes(1);
  });

  it('clear a failed loading fallback when the screen arrives, and keep the layouts', async () => {
    const post = controlled();
    const onError = vi.fn();
    const BadLoading = (): never => {
      throw new Error('loading boom');
    };
    mount('/', [home, { pattern: '/post', lazy: post.lazy, layouts: [Shell] }], { loading: BadLoading, error: Broken, onError });
    const shell = find('#shell');
    await go('/post');
    expect(text()).toBe('/post: Error: loading boomRetry');
    expect(find('#shell')).toBe(shell);
    expect(onError.mock.calls).toEqual([[new Error('loading boom'), { pattern: '/post', phase: 'render' }]]);
    await post.resolve(screen('Post'));
    expect(text()).toBe('Post');
    expect(find('#shell')).toBe(shell);
    const heading = find('h1');
    expect(document.activeElement).toBe(heading);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('keep their screen when the list of routes is written again on every render', async () => {
    const lazy = vi.fn(async () => screen('Inline'));
    const routes = (): RouteDefinition[] => [{ pattern: '/inline', lazy: () => lazy() }];
    mount('/inline', routes(), { loading: Loading });
    app.page?.rerender({ routes: routes() });
    await settle();
    app.page?.rerender({ routes: routes() });
    expect(text()).toBe('Inline');
    expect(lazy).toHaveBeenCalledTimes(1);
  });

  it('ignore a load that ends after the unmount', async () => {
    const onError = vi.fn();
    for (const end of ['resolve', 'reject'] as const) {
      const post = controlled();
      mount('/post', [{ pattern: '/post', lazy: post.lazy }], { onError });
      app.page?.unmount();
      await post[end](screen('Post'));
    }
    app.router?.prefetch('/post');
    expect(onError).not.toHaveBeenCalled();
    expect(app.unhandled).toEqual([]);
  });
});

describe('the definition of a route', () => {
  it('takes component or lazy, never both nor neither', () => {
    // @ts-expect-error both
    const both: RouteDefinition = { pattern: '/x', component: Home, lazy: async () => Home };
    // @ts-expect-error neither
    const neither: RouteDefinition = { pattern: '/x' };
    // @ts-expect-error a promise is not a loader
    const started: RouteDefinition = { pattern: '/x', lazy: Promise.resolve(Home) };
    expect(() => mount('/', [both])).toThrow(new TypeError('pages: route "/x" has both `component` and `lazy`; keep one'));
    expect(() => mount('/', [neither])).toThrow(new TypeError('pages: route "/x" needs a `component` or a `lazy`'));
    expect(() => mount('/', [started])).toThrow('pages: route "/x" needs a function in `lazy`');
  });

  it('accepts a loader of a component typed by its pattern', () => {
    const Post = ({ params }: RouteProps<'/posts/:slug'>) => h('b', null, params.slug);
    const route: RouteDefinition = { pattern: '/posts/:slug', lazy: () => Promise.resolve({ default: Post }) };
    // @ts-expect-error a module without a default export
    const named: RouteDefinition = { pattern: '/x', lazy: () => Promise.resolve({ Post }) };
    expect([route.component, named.component]).toEqual([undefined, undefined]);
  });
});

describe('a load that fails', () => {
  it('focus the title on a retry that loads the screen after a failure at mount', async () => {
    const post = controlled();
    mount('/post', [{ pattern: '/post', lazy: post.lazy, title: 'Post' }], { loading: Loading, error: Broken });
    await settle();
    await post.reject(new Error('offline'), 0);
    expect(text()).toBe('/post: Error: offlineRetry');
    find('button').click();
    await settle();
    expect(text()).toBe('loading /post');
    await post.resolve(screen('Post'), 1);
    const heading = find('h1');
    expect(heading.tagName).toBe('H1');
    expect(heading.textContent).toBe('Post');
    expect(document.activeElement).toBe(heading);
  });

  it('focus the title on a retry after a loader failure on a query-only navigation', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/a', lazy: post.lazy, title: 'A' }], { loading: Loading, error: Broken });
    await go('/a');
    await post.reject(new Error('first'), 0);
    expect(text()).toBe('/a: Error: firstRetry');
    await go('/a?x=1');
    await post.reject(new Error('again'), 1);
    expect(text()).toBe('/a: Error: againRetry');
    find('button').click();
    await settle();
    await post.resolve(screen('A'), 2);
    const heading = find('h1');
    expect(heading.tagName).toBe('H1');
    expect(heading.textContent).toBe('A');
    expect(document.activeElement).toBe(heading);
  });

  it('shows the error inside the layouts, tells onError once, and reset loads again', async () => {
    const post = controlled();
    const onError = vi.fn();
    mount('/', [home, { pattern: '/post', lazy: post.lazy, layouts: [Shell] }], { loading: Loading, error: Broken, onError });
    const shell = find('#shell');
    await go('/post');
    const offline = new Error('offline');
    await post.reject(offline);
    expect(text()).toBe('/post: Error: offlineRetry');
    expect(find('#shell')).toBe(shell);
    expect(onError.mock.calls).toEqual([[offline, { pattern: '/post', phase: 'load' }]]);
    find('button').click();
    await settle();
    expect(text()).toBe('loading /post');
    await post.reject(new Error('still'));
    expect(text()).toContain('still');
    expect(onError).toHaveBeenCalledTimes(2);
    find('button').click();
    await settle();
    await post.resolve(screen('Post'));
    expect(text()).toBe('Post');
    const heading = find('h1');
    expect(heading.tagName).toBe('H1');
    expect(heading.textContent).toBe('Post');
    expect(document.activeElement).toBe(heading);
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(post.lazy).toHaveBeenCalledTimes(3);
    expect(app.unhandled).toEqual([]);
  });

  it('is cleared by the next navigation, and tried again by another visit', async () => {
    const post = controlled();
    mount('/', [home, { pattern: '/post', lazy: post.lazy }], { error: Broken });
    await go('/post');
    await post.reject('gone');
    expect(text()).toContain('gone');
    await go('/');
    expect(text()).toBe('Home');
    await go('/post');
    expect(text()).toBe('');
    await post.resolve(screen('Post'));
    expect(text()).toBe('Post');
  });

  it('covers a loader that throws and one that gives no component', async () => {
    const routes: RouteDefinition[] = [
      { pattern: '/throws', error: Broken, lazy: () => { throw new Error('at once'); } },
      { pattern: '/empty', lazy: async () => ({}) as never },
      { pattern: '/null', lazy: async () => null as never },
    ];
    const Other = ({ error }: RouteErrorProps) => h('p', null, String(error));
    mount('/throws', routes, { error: Other });
    await settle();
    expect(text()).toBe('/throws: Error: at onceRetry');
    for (const path of ['/empty', '/null']) {
      app.page?.unmount();
      mount(path, routes, { error: Other });
      await settle();
      expect(text()).toBe(`TypeError: pages: the \`lazy\` of route "${path}" must resolve to a component or to a module with one as its default export`);
    }
  });

  it('renders nothing with onError alone, and is thrown when nobody takes it', async () => {
    const onError = vi.fn();
    const routes: RouteDefinition[] = [{ pattern: '/x', layouts: [Shell], lazy: () => Promise.reject(new Error('lost')) }];
    mount('/x', routes, { onError });
    await settle();
    expect(find('#shell').innerHTML).toBe('<input>');
    expect(onError).toHaveBeenCalledTimes(1);
    app.page?.unmount();
    expect(app.unhandled).toEqual([]);
    mount('/x', routes);
    await settle();
    expect(app.unhandled).toEqual([new Error('lost')]);
  });
});

describe('prefetch', () => {
  const link = (lazy: () => Promise<typeof Home>, props: Partial<LinkProps> = {}): HTMLAnchorElement => {
    const Links = () => h('nav', null, h(Probe, null), h(Link, { to: '/post?x=1', ...props }, 'Go'));
    mount('/', [{ pattern: '/', component: Links }, { pattern: '/post', lazy }], { loading: Loading, error: Broken });
    return find<HTMLAnchorElement>('a');
  };
  const enter = (anchor: HTMLElement): boolean => anchor.dispatchEvent(new PointerEvent('pointerenter'));

  it('loads once when the pointer or the focus reaches the link, without navigating', async () => {
    const post = controlled();
    const anchor = link(post.lazy as never);
    const { length } = history;
    expect(anchor.outerHTML).toBe('<a href="/post?x=1">Go</a>');
    expect(post.lazy).not.toHaveBeenCalled();
    enter(anchor);
    expect(post.lazy).toHaveBeenCalledTimes(1);
    anchor.focus();
    enter(anchor);
    await post.resolve(screen('Post'));
    enter(anchor);
    expect(post.lazy).toHaveBeenCalledTimes(1);
    expect(text()).toBe('Go');
    expect([location.pathname, history.length]).toEqual(['/', length]);
    await go('/post');
    expect(text()).toBe('Post');
    expect(post.lazy).toHaveBeenCalledTimes(1);
  });

  it('loads on focus alone', () => {
    const lazy = vi.fn(async () => Home);
    link(lazy).focus();
    expect(lazy).toHaveBeenCalledTimes(1);
  });

  it('is joined by a navigation that comes before it ends', async () => {
    const post = controlled();
    enter(link(post.lazy as never));
    await go('/post');
    expect(text()).toBe('loading /post');
    await post.resolve(screen('Post'));
    expect(text()).toBe('Post');
    expect(post.lazy).toHaveBeenCalledTimes(1);
  });

  it('fails without a trace, and the navigation loads again', async () => {
    const post = controlled();
    const anchor = link(post.lazy as never);
    const onError = vi.fn();
    app.page?.rerender({ ...{ routes: [{ pattern: '/', component: () => h(Probe, null) }, { pattern: '/post', lazy: post.lazy }] }, onError });
    void anchor;
    app.router.prefetch('/post');
    await post.reject(new Error('offline'));
    expect(onError).not.toHaveBeenCalled();
    expect(app.unhandled).toEqual([]);
    expect(location.pathname).toBe('/');
    await go('/post');
    expect(post.lazy).toHaveBeenCalledTimes(2);
    await post.resolve(screen('Post'));
    expect(text()).toBe('Post');
  });

  it('leaves alone a link that opts out, opens elsewhere or is not of the site', () => {
    const lazy = vi.fn(async () => Home);
    for (const props of [{ prefetch: false }, { target: '_blank' }, { download: 'x' }, { rel: 'external' }, { to: 'https://example.com/post' }]) {
      const anchor = link(lazy, props);
      enter(anchor);
      anchor.focus();
      expect(anchor.hasAttribute('prefetch')).toBe(false);
      app.page?.unmount();
    }
    expect(lazy).not.toHaveBeenCalled();
  });

  it('keeps the handlers of the link', () => {
    for (const to of ['/post', 'https://example.com/']) {
      const onPointerEnter = vi.fn();
      const onFocus = vi.fn();
      const anchor = link(async () => Home, { to, onPointerEnter, onFocus });
      enter(anchor);
      anchor.focus();
      expect(onPointerEnter).toHaveBeenCalledTimes(1);
      expect(onFocus).toHaveBeenCalledTimes(1);
      app.page?.unmount();
    }
  });

  it('does nothing for other routes and refuses another site', () => {
    const lazy = vi.fn(async () => Home);
    link(lazy);
    app.router.prefetch('/');
    app.router.prefetch('/nothing');
    for (const to of ['//host/post', 'https://example.com/post', 'post']) expect(() => app.router.prefetch(to), to).toThrow(TypeError);
    expect(lazy).not.toHaveBeenCalled();
    app.page?.unmount();
    app.router.prefetch('/post');
    expect(lazy).not.toHaveBeenCalled();
  });
});

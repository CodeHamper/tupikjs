// @vitest-environment jsdom
import { h } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { ErrorBoundary, Router, useRouter } from '../router.js';
import type { LayoutProps, NavigationEndDetail, NavigationStartDetail, RouteDefinition, RouteErrorProps, RouterProps } from '../router.js';
import { mountRoute } from '../testing.js';
import { app, controlled, find, go, Loading, mount, Probe, screen, settle, setupRouterTests, Shell, text, travel } from './router-fixture.js';

setupRouterTests();

/** Every event, in order, with what the page showed at that moment. */
let events: (({ type: 'start' } & NavigationStartDetail) | ({ type: 'end' } & NavigationEndDetail))[] = [];
let shown: string[] = [];
const onStart = (event: WindowEventMap['tk:navigation-start']): void => {
  events.push({ type: 'start', ...event.detail });
  shown.push(text());
};
const onEnd = (event: WindowEventMap['tk:navigation-end']): void => {
  events.push({ type: 'end', ...event.detail });
  shown.push(text());
};
/** The events in short: `start /a`, `end /a loaded`. */
const brief = (): string[] => events.map((event) => (event.type === 'start' ? `start ${event.to}` : `end ${event.to} ${event.status}`));

beforeEach(() => {
  events = [];
  shown = [];
  window.addEventListener('tk:navigation-start', onStart);
  window.addEventListener('tk:navigation-end', onEnd);
});
afterEach(() => {
  window.removeEventListener('tk:navigation-start', onStart);
  window.removeEventListener('tk:navigation-end', onEnd);
});

const Bad = () => {
  throw new Error('boom');
};
const base: readonly RouteDefinition[] = [
  { pattern: '/', component: screen('Home') },
  { pattern: '/posts/:slug', component: screen('Post') },
  { pattern: '/bad', component: Bad, error: () => h(Probe, null) },
];

describe('navigation events', () => {
  it('start before and end after the screen changes, with the addresses, the pattern and the trigger', async () => {
    mount('/', base);
    await settle();
    expect(events).toEqual([]);
    await go('/posts/a?page=1#x');
    const pushed = { from: '/', to: '/posts/a?page=1#x', pathname: '/posts/a', pattern: '/posts/:slug' };
    expect(events).toEqual([{ type: 'start', ...pushed, trigger: 'push' }, { type: 'end', ...pushed, status: 'loaded' }]);
    expect(shown).toEqual(['Home', 'Posta']);
    events = [];
    await go('/nothing', { replace: true });
    const replaced = { from: '/posts/a?page=1#x', to: '/nothing', pathname: '/nothing', pattern: undefined };
    expect(events).toEqual([{ type: 'start', ...replaced, trigger: 'replace' }, { type: 'end', ...replaced, status: 'loaded' }]);
    events = [];
    await travel(-1);
    const back = { from: '/nothing', to: '/', pathname: '/', pattern: '/' };
    expect(events).toEqual([{ type: 'start', ...back, trigger: 'popstate' }, { type: 'end', ...back, status: 'loaded' }]);
    expectTypeOf<NavigationStartDetail['trigger']>().toEqualTypeOf<'push' | 'replace' | 'popstate'>();
  });

  it('do not fire on the first render, a move to a fragment, the same address or a prefetch', async () => {
    const post = controlled();
    mount('/lazy', [...base, { pattern: '/lazy', lazy: async () => screen('Lazy') }, { pattern: '/later', lazy: post.lazy }]);
    await settle();
    await go('/lazy#part');
    await go('/lazy');
    app.router.prefetch('/later');
    await post.resolve(screen('Later'));
    expect(events).toEqual([]);
    await go('/lazy?page=2');
    expect(brief()).toEqual(['start /lazy?page=2', 'end /lazy?page=2 loaded']);
  });

  it('wait for a lazy screen, through a move to a fragment too', async () => {
    const post = controlled();
    mount('/', [...base, { pattern: '/post', lazy: post.lazy }], { loading: () => h('i', null, h(Probe, null), 'loading') });
    await go('/post');
    await go('/post#part');
    expect(brief()).toEqual(['start /post']);
    await post.resolve(screen('Post'));
    expect(brief()).toEqual(['start /post', 'end /post loaded']);
    expect(shown).toEqual(['Home', 'Post']);
  });

  it('end with error when the load or the render fails, and a retry fires none', async () => {
    const post = controlled();
    mount('/', [...base, { pattern: '/post', lazy: post.lazy }], { error: ({ reset }) => h('button', { onClick: reset }, h(Probe, null), 'Retry') });
    await go('/post');
    await post.reject(new Error('offline'));
    expect(brief()).toEqual(['start /post', 'end /post error']);
    app.page!.container.querySelector('button')!.click();
    await settle();
    await post.resolve(screen('Post'));
    expect(text()).toBe('Post');
    expect(events).toHaveLength(2);
    await go('/bad');
    expect(brief().slice(2)).toEqual(['start /bad', 'end /bad error']);
  });

  it('end with error when the error leaves the Router', async () => {
    const App = (props: RouterProps) => h(ErrorBoundary, { fallback: () => h('p', null, 'outside') }, h(Router, props));
    for (const route of [{ pattern: '/x', component: Bad }, { pattern: '/x', lazy: () => Promise.reject(new Error('lost')) }] satisfies RouteDefinition[]) {
      events = [];
      const page = mountRoute<RouterProps>(App, { route: '/', props: { routes: [base[0]!, route] } });
      await go('/x');
      expect(page.container.textContent).toBe('outside');
      expect(brief()).toEqual(['start /x', 'end /x error']);
      page.unmount();
    }
  });

  it('cancel the navigation another one replaces, before the new one starts', async () => {
    const b = controlled();
    const c = controlled();
    mount('/', [...base, { pattern: '/b', lazy: b.lazy }, { pattern: '/c', lazy: c.lazy }], { loading: Loading });
    const { navigate } = app.router;
    navigate('/b');
    await settle();
    navigate('/c');
    await settle();
    await b.resolve(screen('B'));
    expect(brief()).toEqual(['start /b', 'end /b cancelled', 'start /c']);
    await c.resolve(screen('C'));
    expect(brief().slice(3)).toEqual(['end /c loaded']);
    events = [];
    // Two in the same tick: only the last is rendered.
    app.router.navigate('/posts/a');
    await go('/posts/b');
    expect(brief()).toEqual(['start /posts/a', 'end /posts/a cancelled', 'start /posts/b', 'end /posts/b loaded']);
    expect(events[2]).toMatchObject({ from: '/posts/a' });
  });

  it('follow a redirect made while the screen mounts', async () => {
    const Old = () => {
      const { navigate } = useRouter();
      useLayoutEffect(() => navigate('/posts/new', { replace: true }), []);
      return null;
    };
    mount('/', [...base, { pattern: '/old', component: Old }]);
    await go('/old');
    expect(brief()).toEqual(['start /old', 'end /old cancelled', 'start /posts/new', 'end /posts/new loaded']);
    // Not before its screen is there: the effects of /old run with the new navigation already started.
    expect(shown.at(-1)).toBe('Postnew');
  });

  it('stay in pairs when a listener navigates', async () => {
    const redirect = (): void => app.router.navigate('/posts/listener');
    mount('/', base);
    window.addEventListener('tk:navigation-end', redirect, { once: true });
    app.router.navigate('/posts/a');
    await go('/posts/b');
    expect(brief()).toEqual(['start /posts/a', 'end /posts/a cancelled', 'start /posts/listener', 'end /posts/listener loaded']);
    expect(text()).toBe('Postlistener');
    events = [];
    window.addEventListener('tk:navigation-start', redirect, { once: true });
    await go('/posts/c');
    // This test listens first, so it sees every event in the order it was fired.
    expect(brief()).toEqual(['start /posts/c', 'end /posts/c cancelled', 'start /posts/listener', 'end /posts/listener loaded']);
  });

  it('cancel at the unmount and then stop', async () => {
    const post = controlled();
    mount('/', [...base, { pattern: '/post', lazy: post.lazy }]);
    const { navigate } = app.router;
    await go('/post');
    app.page?.unmount();
    expect(brief()).toEqual(['start /post', 'end /post cancelled']);
    await post.resolve(screen('Post'));
    navigate('/posts/a');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await settle();
    expect(events).toHaveLength(2);
  });

  it('end with error once and tell onError when a title throws, then reset works', async () => {
    let broken = true;
    const onError = vi.fn();
    const TitleError = ({ error, reset }: RouteErrorProps) =>
      h('div', { role: 'alert' }, `title ${String(error)}`, h('button', { onClick: reset }, 'Retry'));
    const routes: readonly RouteDefinition[] = [
      { pattern: '/', component: screen('Home'), layouts: [Shell], title: 'Home' },
      {
        pattern: '/boom',
        component: screen('Boom'),
        layouts: [Shell],
        title: () => {
          if (broken) throw new Error('title failed');
          return 'Boom title';
        },
      },
    ];
    mount('/', routes, { error: TitleError, onError });
    const shell = find('#shell');
    await go('/boom');
    expect(brief()).toEqual(['start /boom', 'end /boom error']);
    expect(events).toHaveLength(2);
    expect(text()).toBe('title Error: title failedRetry');
    expect(find('#shell')).toBe(shell);
    expect(onError.mock.calls).toEqual([[new Error('title failed'), { pattern: '/boom', phase: 'render' }]]);
    expect(document.title).toBe('Home');
    broken = false;
    find('button').click();
    await settle();
    expect(text()).toBe('Boom');
    expect(document.title).toBe('Boom title');
    expect(document.activeElement).toBe(find('h1'));
    expect(events).toHaveLength(2);
  });

  it('end before a title error leaves the Router, and tell the external boundary once', async () => {
    const external = vi.fn();
    const App = (props: RouterProps) =>
      h(ErrorBoundary, { fallback: () => h('p', null, 'outside'), onError: external }, h(Router, props));
    const routes: readonly RouteDefinition[] = [
      { pattern: '/', component: screen('Home') },
      { pattern: '/bad-title', component: screen('X'), title: () => { throw new Error('title lost'); } },
    ];
    const page = mountRoute<RouterProps>(App, { route: '/', props: { routes } });
    await go('/bad-title');
    expect(page.container.textContent).toBe('outside');
    expect(brief()).toEqual(['start /bad-title', 'end /bad-title error']);
    expect(external.mock.calls).toEqual([[new Error('title lost'), { phase: 'render' }]]);
    page.unmount();
  });

  it('end with error when a layout throws, with the fallback outside the failed layouts', async () => {
    let broken = false;
    const onError = vi.fn();
    const BadLayout = ({ children }: LayoutProps) => {
      if (broken) throw new Error('layout failed');
      return h('div', { id: 'layout' }, children);
    };
    const LayoutError = ({ error, reset }: RouteErrorProps) =>
      h('div', { role: 'alert' }, `layout ${String(error)}`, h('button', { onClick: reset }, 'Retry'));
    const routes: readonly RouteDefinition[] = [
      { pattern: '/', component: screen('Home'), layouts: [BadLayout] },
      { pattern: '/x', component: screen('X'), layouts: [BadLayout] },
    ];
    mount('/', routes, { error: LayoutError, onError });
    expect(find('#layout')).toBeDefined();
    broken = true;
    await go('/x');
    expect(brief()).toEqual(['start /x', 'end /x error']);
    expect(events).toHaveLength(2);
    expect(app.page?.container.querySelector('#layout')).toBeNull();
    expect(text()).toBe('layout Error: layout failedRetry');
    expect(onError.mock.calls).toEqual([[new Error('layout failed'), { pattern: '/x', phase: 'render' }]]);
    broken = false;
    find('button').click();
    await settle();
    expect(find('#layout')).toBeDefined();
    expect(text()).toBe('X');
    expect(document.activeElement).toBe(find('h1'));
    expect(events).toHaveLength(2);
    // Another navigation clears the error too.
    broken = true;
    await go('/');
    expect(brief().slice(2)).toEqual(['start /', 'end / error']);
    expect(onError).toHaveBeenCalledTimes(2);
  });

  it('announce error, not loaded, when a layout throws under a boundary outside the Router', async () => {
    let broken = false;
    const external = vi.fn();
    const BadLayout = ({ children }: LayoutProps) => {
      if (broken) throw new Error('layout failed');
      return h('div', { id: 'layout' }, children);
    };
    const App = (props: RouterProps) =>
      h(ErrorBoundary, { fallback: () => h('p', null, 'outside'), onError: external }, h(Router, props));
    const routes: readonly RouteDefinition[] = [
      { pattern: '/', component: screen('Home'), layouts: [BadLayout] },
      { pattern: '/x', component: screen('X'), layouts: [BadLayout] },
    ];
    const page = mountRoute<RouterProps>(App, { route: '/', props: { routes } });
    broken = true;
    await go('/x');
    expect(page.container.textContent).toBe('outside');
    expect(brief()).toEqual(['start /x', 'end /x error']);
    expect(external.mock.calls).toEqual([[new Error('layout failed'), { phase: 'render' }]]);
    page.unmount();
  });

  it('end with error when the loading fallback throws, and never loaded after', async () => {
    const post = controlled();
    const onError = vi.fn();
    const BadLoading = (): never => {
      throw new Error('loading failed');
    };
    const LoadingError = ({ error, reset }: RouteErrorProps) =>
      h('div', { role: 'alert' }, `loading ${String(error)}`, h('button', { onClick: reset }, 'Retry'));
    mount(
      '/',
      [
        { pattern: '/', component: screen('Home'), layouts: [Shell] },
        { pattern: '/post', lazy: post.lazy, layouts: [Shell] },
      ],
      { loading: BadLoading, error: LoadingError, onError },
    );
    const shell = find('#shell');
    await go('/post');
    expect(brief()).toEqual(['start /post', 'end /post error']);
    expect(find('#shell')).toBe(shell);
    expect(text()).toBe('loading Error: loading failedRetry');
    expect(onError.mock.calls).toEqual([[new Error('loading failed'), { pattern: '/post', phase: 'render' }]]);
    await post.resolve(screen('Post'));
    expect(text()).toBe('Post');
    expect(events).toHaveLength(2);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('end with error when the screen throws, once even under a boundary outside the Router', async () => {
    const onError = vi.fn();
    const external = vi.fn();
    const Own = ({ error, reset }: RouteErrorProps) => h('p', null, `own ${String(error)}`, h('button', { onClick: reset }, 'Retry'));
    const App = (props: RouterProps) =>
      h(ErrorBoundary, { fallback: () => h('p', null, 'outside'), onError: external }, h(Router, props));
    const page = mountRoute<RouterProps>(App, {
      route: '/',
      props: { routes: [{ pattern: '/', component: screen('Home') }, { pattern: '/bad', component: Bad, error: Own }], onError },
    });
    await go('/bad');
    expect(brief()).toEqual(['start /bad', 'end /bad error']);
    expect(page.container.textContent).toBe('own Error: boomRetry');
    expect(onError.mock.calls).toEqual([[new Error('boom'), { pattern: '/bad', phase: 'render' }]]);
    expect(external).not.toHaveBeenCalled();
    page.unmount();
  });

  it('drive a progress bar that is on only while a screen loads', async () => {
    const bar = document.body.appendChild(document.createElement('progress'));
    bar.hidden = true;
    const show = (): void => void (bar.hidden = false);
    const hide = (): void => void (bar.hidden = true);
    window.addEventListener('tk:navigation-start', show);
    window.addEventListener('tk:navigation-end', hide);
    const post = controlled();
    mount('/', [...base, { pattern: '/post', lazy: post.lazy }]);
    await go('/post');
    expect(bar.hidden).toBe(false);
    await post.resolve(screen('Post'));
    expect(bar.hidden).toBe(true);
    window.removeEventListener('tk:navigation-start', show);
    window.removeEventListener('tk:navigation-end', hide);
  });
});

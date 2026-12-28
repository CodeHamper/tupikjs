// @vitest-environment jsdom
import { Component, createContext, h, render } from 'preact';
import type { ComponentChildren } from 'preact';
import { useContext, useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { renderToString } from 'preact-render-to-string';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { Link, Router, useRouter } from '../router.js';
import type { LinkProps, RouteDefinition, RouteProps, RouterProps, RouterState } from '../router.js';
import { mountRoute } from '../testing.js';
import type { MountedRoute, RouteTestOptions } from '../testing.js';

let page: MountedRoute<RouterProps> | undefined;
/** The router seen by the screen on show. */
let router: RouterState;
const scrollTo = vi.fn();

const address = (): string => location.pathname + location.search + location.hash;
const text = (): string => page?.container.textContent ?? '';

/** Lets Preact flush the render and the effects a state change scheduled. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  history.replaceState(null, '', '/start');
  document.title = 'Before';
  document.body.replaceChildren();
  scrollTo.mockReset();
  vi.stubGlobal('scrollTo', scrollTo);
});

afterEach(() => {
  page?.unmount();
  page = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Probe(): null {
  router = useRouter();
  return null;
}

function screen(name: string) {
  return function Screen(props: RouteProps) {
    return h('main', null, h('h1', null, name), h(Probe, null), h('p', null, JSON.stringify([props.params, props.query, props.hash])));
  };
}

const routes: readonly RouteDefinition[] = [
  { pattern: '/', component: screen('Home'), title: 'Home' },
  { pattern: '/posts/:slug', component: screen('Post'), title: ({ params, query }) => `Post ${params['slug']} ${query['page'] ?? ''}`.trim() },
  { pattern: '/files/*path', component: screen('Files') },
];

function mount(at: RouteTestOptions, props: Partial<RouterProps> = {}): void {
  page = mountRoute<RouterProps>(Router, { ...at, props: { routes, ...props } });
}

async function go(...args: Parameters<RouterState['navigate']>): Promise<void> {
  router.navigate(...args);
  await settle();
}

/** `history.back()` and `forward()` fire `popstate` later. */
async function travel(move: () => void): Promise<void> {
  const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
  move();
  await arrived;
  await settle();
}

describe('Router', () => {
  it('renders the route of the address with its parameters, query and fragment', () => {
    mount({ route: '/posts/:slug', params: { slug: 'olá mundo' }, query: { page: 2, tag: ['chá', 'b'] }, hash: 'topo' });
    expect(text()).toBe('Post[{"slug":"olá mundo"},{"page":"2","tag":"chá"},"#topo"]');
    expect(router).toMatchObject({ pathname: '/posts/ol%C3%A1%20mundo', pattern: '/posts/:slug', params: { slug: 'olá mundo' }, hash: '#topo' });
    expect(router.url).toBe(page?.url);
    expect(router.searchParams.getAll('tag')).toEqual(['chá', 'b']);
  });

  it('renders notFound, or nothing, when no route matches', async () => {
    mount({ route: '/nothing', query: 'a=1' }, { notFound: screen('Missing') });
    expect(text()).toBe('Missing[{},{"a":"1"},""]');
    expect(router.pattern).toBeUndefined();
    expect(document.title).toBe('Before');
    await go('/');
    expect(text()).toContain('Home');
    page?.unmount();
    mount({ route: '/nothing' });
    expect(text()).toBe('');
  });

  it('pushes and replaces, updating the screen, the query and the history', async () => {
    mount({ route: '/' });
    const { length } = history;
    await go('/posts/a?page=1#x');
    expect(address()).toBe('/posts/a?page=1#x');
    expect(text()).toBe('Post[{"slug":"a"},{"page":"1"},"#x"]');
    expect(history.length).toBe(length + 1);
    await go('/posts/a?page=2', { replace: true });
    expect(text()).toBe('Post[{"slug":"a"},{"page":"2"},""]');
    expect(history.length).toBe(length + 1);
    await go('/files/olá/b c');
    expect(address()).toBe('/files/ol%C3%A1/b%20c');
    expect(text()).toContain('{"path":"olá/b c"}');
    expect(router.pattern).toBe('/files/*path');
  });

  it('keeps the last of several navigations', async () => {
    mount({ route: '/' });
    router.navigate('/posts/a');
    await go('/posts/b');
    expect(address()).toBe('/posts/b');
    expect(text()).toContain('"slug":"b"');
  });

  it('refuses an address outside the site before touching the history', async () => {
    mount({ route: '/' });
    const { length } = history;
    for (const to of ['//host/a', '/\\host', 'https://example.com/', 'javascript:alert(1)', 'posts/a', '']) {
      expect(() => router.navigate(to), to).toThrow(TypeError);
    }
    await settle();
    expect(address()).toBe('/');
    expect(history.length).toBe(length);
  });

  it('follows back and forward', async () => {
    mount({ route: '/' });
    await go('/posts/a?page=1');
    await go('/posts/b');
    await travel(() => history.back());
    expect(text()).toBe('Post[{"slug":"a"},{"page":"1"},""]');
    expect(document.title).toBe('Post a 1');
    await travel(() => history.back());
    expect(text()).toContain('Home');
    await travel(() => history.go(2));
    expect(text()).toContain('"slug":"b"');
  });

  it('listens once and stops at unmount', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const calls = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.filter(([type]) => type === 'popstate');
    mount({ route: '/' });
    await go('/posts/a');
    expect(calls(add)).toHaveLength(1);
    expect(calls(remove)).toHaveLength(0);
    page?.unmount();
    expect(calls(remove)).toEqual([[...(calls(add)[0] ?? [])]]);
  });

  it('ignores a navigation that ends after the unmount, still checking the address', () => {
    mount({ route: '/' });
    page?.unmount();
    router.navigate('/posts/late');
    expect(address()).toBe('/start');
    expect(() => router.navigate('//host')).toThrow(TypeError);
  });

  it('lets a screen redirect from an effect, on the first render too', async () => {
    const redirecting = (use: typeof useEffect) => () => {
      const { navigate } = useRouter();
      use(() => navigate('/posts/new', { replace: true }), []);
      return h('p', null, 'old');
    };
    for (const use of [useEffect, useLayoutEffect]) {
      mount({ route: '/old' }, { routes: [...routes, { pattern: '/old', component: redirecting(use) }] });
      await vi.waitFor(() => expect(text()).toContain('"slug":"new"'));
      expect(address()).toBe('/posts/new');
      page?.unmount();
    }
  });

  it('is one tree: context around it is shared and survives a navigation', async () => {
    const Count = createContext({ n: 0, add: () => {} });
    const Counter = () => {
      const { n, add } = useContext(Count);
      return h('button', { onClick: add }, `n=${n}`, h(Probe, null));
    };
    const list = [{ pattern: '/', component: Counter }, { pattern: '/other', component: () => h('section', null, h(Counter, null)) }];
    function App() {
      const [n, setN] = useState(0);
      return h(Count.Provider, { value: { n, add: () => setN((old) => old + 1) } }, h(Router, { routes: list }));
    }
    const app = mountRoute(App, { route: '/' });
    app.container.querySelector('button')?.click();
    await settle();
    await go('/other');
    expect(app.container.querySelector('section')?.textContent).toBe('n=1');
    app.unmount();
  });

  it('keeps the component of a route between its addresses and starts again on another route', async () => {
    let mounts = 0;
    const Same = () => {
      useLayoutEffect(() => void (mounts += 1), []);
      return h(Probe, null);
    };
    mount({ route: '/a/1' }, { routes: [{ pattern: '/a/:id', component: Same }, { pattern: '/b/:id', component: Same }] });
    await go('/a/2');
    expect(mounts).toBe(1);
    await go('/b/2');
    expect(mounts).toBe(2);
  });

  it('follows a new list of routes, and refuses an invalid one', () => {
    mount({ route: '/late' });
    expect(text()).toBe('');
    page?.rerender({ routes: [{ pattern: '/late', component: screen('Late') }] });
    expect(text()).toContain('Late');
    expect(() => page?.rerender({ routes: [{ pattern: 'late', component: screen('Late') }] })).toThrow('pages: route pattern "late"');
  });

  it('takes class components and components typed by their pattern', () => {
    class Post extends Component<RouteProps<'/posts/:slug'>> {
      override render(): ComponentChildren {
        return h('i', null, this.props.params.slug);
      }
    }
    const File = ({ params }: RouteProps<'/files/*path'>) => h('b', null, params.path);
    expectTypeOf<RouteProps<'/files/*path'>['params']>().toEqualTypeOf<{ readonly path: string }>();
    const typed: readonly RouteDefinition[] = [{ pattern: '/posts/:slug', component: Post }, { pattern: '/files/*path', component: File }];
    // @ts-expect-error a component that needs other props is not a screen
    const wrong: RouteDefinition = { pattern: '/', component: (props: { size: number }) => h('p', null, props.size) };
    class Sized extends Component<{ size: number }> {
      override render(): ComponentChildren {
        return this.props.size;
      }
    }
    // @ts-expect-error nor is a class of other props
    const wrongClass: RouteDefinition = { pattern: '/', component: Sized };
    expect([wrong.pattern, wrongClass.pattern]).toEqual(['/', '/']);
    mount({ route: '/posts/a' }, { routes: typed });
    expect(text()).toBe('a');
  });
});

describe('document.title', () => {
  it('is set at mount, on navigation and on back, and put back at unmount', async () => {
    mount({ route: '/' });
    expect(document.title).toBe('Home');
    await go('/posts/a');
    expect(document.title).toBe('Post a');
    await go('/posts/a?page=2');
    expect(document.title).toBe('Post a 2');
    await travel(() => history.go(-2));
    expect(document.title).toBe('Home');
    page?.unmount();
    expect(document.title).toBe('Before');
  });

  it('goes back to the first title on a route without one', async () => {
    mount({ route: '/' });
    await go('/files/a');
    expect(document.title).toBe('Before');
    await go('/nothing');
    expect(document.title).toBe('Before');
  });

  it('leaves alone a title it did not set', async () => {
    mount({ route: '/files/a' });
    document.title = 'Set by the screen';
    await go('/files/b');
    page?.unmount();
    expect(document.title).toBe('Set by the screen');
  });
});

describe('focus and scroll', () => {
  const focused = (): string | null => (document.activeElement === document.body ? null : (document.activeElement?.textContent ?? null));

  it('focuses the title when the path changes, not at mount', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    mount({ route: '/' });
    await settle();
    expect(focus).not.toHaveBeenCalled();
    await go('/posts/a');
    expect(focused()).toBe('Post');
    expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    await travel(() => history.back());
    expect(focused()).toBe('Home');
    await go('/posts/b', { replace: true });
    expect(focused()).toBe('Post');
  });

  it('leaves the focus where it is when only the query or fragment changes', async () => {
    mount({ route: '/posts/a' });
    await go('/posts/a?page=2');
    await go('/posts/a?page=2#x');
    expect(focused()).toBeNull();
    await go('/posts/a?page=3', { focus: true });
    expect(focused()).toBe('Post');
  });

  it('can be turned off, for the Router and for one navigation', async () => {
    mount({ route: '/' }, { focusTitle: false });
    await go('/posts/a');
    await travel(() => history.back());
    expect(focused()).toBeNull();
    await go('/posts/a', { focus: true });
    expect(focused()).toBe('Post');
    page?.unmount();
    mount({ route: '/' });
    await go('/posts/a', { focus: false });
    expect(focused()).toBeNull();
  });

  it('looks inside the Router only, for the selector, and keeps a tabindex', async () => {
    const outside = document.body.appendChild(document.createElement('h1'));
    const Marked = () => h('div', null, h(Probe, null), h('h2', { 'data-route-title': '', tabIndex: 0 }, 'Marked'), h('h3', null, 'Third'));
    const list = [{ pattern: '/', component: () => h(Probe, null) }, { pattern: '/marked', component: Marked }];
    mount({ route: '/marked' }, { routes: list });
    await go('/');
    expect(focused()).toBeNull();
    expect(outside.hasAttribute('tabindex')).toBe(false);
    await go('/marked');
    expect(focused()).toBe('Marked');
    expect(document.activeElement?.getAttribute('tabindex')).toBe('0');
    page?.rerender({ routes: list, titleSelector: 'h3' });
    await go('/');
    await go('/marked');
    expect(focused()).toBe('Third');
  });

  it('scrolls to the top on push and replace, unless told not to, and never on back', async () => {
    mount({ route: '/' });
    await settle();
    expect(scrollTo).not.toHaveBeenCalled();
    await go('/posts/a');
    expect(scrollTo.mock.calls).toEqual([[0, 0]]);
    await go('/posts/b', { replace: true });
    expect(scrollTo).toHaveBeenCalledTimes(2);
    await go('/posts/c', { scroll: false });
    await travel(() => history.back());
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });

  it('scrolls to the element of the fragment when there is one', async () => {
    const seen: string[] = [];
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      seen.push(this.id);
    };
    try {
      const Long = () => h('div', null, h(Probe, null), h('p', { id: 'seção' }, 'x'));
      mount({ route: '/long' }, { routes: [{ pattern: '/long', component: Long }] });
      await go('/long#seção');
      expect(seen).toEqual(['seção']);
      await go('/long#missing');
      await go('/long#%');
      expect(scrollTo).toHaveBeenCalledTimes(2);
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });

  it('works where scrollTo does not exist', async () => {
    vi.stubGlobal('scrollTo', undefined);
    mount({ route: '/' });
    await go('/posts/a');
    expect(text()).toContain('Post');
  });
});

describe('Link', () => {
  /** Mounts one link at `/` and gives back its element. */
  function link(props: Partial<LinkProps> = {}): HTMLAnchorElement {
    const Home = () => h('nav', null, h(Probe, null), h(Link, { to: '/posts/olá?page=1', ...props }, 'Go'));
    mount({ route: '/' }, { routes: [{ pattern: '/', component: Home }, ...routes.slice(1)] });
    return page!.container.querySelector('a')!;
  }

  /**
   * Clicks and says whether the router took the click. The default action is stopped at the window afterwards, because
   * jsdom does not load pages.
   */
  function click(anchor: HTMLAnchorElement, init: MouseEventInit = {}): boolean {
    let taken = false;
    window.addEventListener(
      'click',
      (event) => {
        taken = event.defaultPrevented;
        event.preventDefault();
      },
      { once: true },
    );
    anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }));
    return taken;
  }

  it('is an ordinary anchor, encoded, that pushes on a plain click', async () => {
    const anchor = link({ class: 'nav', id: 'go' });
    expect(anchor.outerHTML).toBe('<a class="nav" id="go" href="/posts/ol%C3%A1?page=1">Go</a>');
    const { length } = history;
    expect(click(anchor)).toBe(true);
    await settle();
    expect(address()).toBe('/posts/ol%C3%A1?page=1');
    expect(text()).toBe('Post[{"slug":"olá"},{"page":"1"},""]');
    expect(history.length).toBe(length + 1);
  });

  it('replaces when asked, and for the current address', () => {
    const { length } = history;
    expect(click(link({ replace: true }))).toBe(true);
    expect(address()).toBe('/posts/ol%C3%A1?page=1');
    page?.unmount();
    expect(click(link({ to: '/' }))).toBe(true);
    expect(history.length).toBe(length);
  });

  it('leaves to the browser every other click', () => {
    const anchor = link();
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { button: 2 }]) {
      expect(click(anchor, init), JSON.stringify(init)).toBe(false);
    }
    expect(address()).toBe('/');
  });

  it('leaves to the browser a target, a download and rel=external', () => {
    for (const props of [{ target: '_blank' }, { target: 'frame' }, { download: true }, { download: 'a.txt' }, { rel: 'nofollow external' }]) {
      expect(click(link(props)), JSON.stringify(props)).toBe(false);
      expect(address()).toBe('/');
      page?.unmount();
    }
    for (const props of [{ target: '_self' as const }, { download: false }, { rel: 'nofollow' }]) {
      expect(click(link(props)), JSON.stringify(props)).toBe(true);
      page?.unmount();
    }
  });

  it('runs onClick first and respects preventDefault', () => {
    const seen: string[] = [];
    expect(click(link({ onClick: () => void seen.push(address()) }))).toBe(true);
    expect(seen).toEqual(['/']);
    page?.unmount();
    click(link({ onClick: (event) => event.preventDefault() }));
    expect(address()).toBe('/');
  });

  it('renders any other address as a plain link', () => {
    const onClick = vi.fn();
    for (const to of ['https://example.com/a', '//example.com/a', 'mailto:a@example.com', '#top', '?page=2']) {
      const anchor = link({ to, onClick });
      expect(anchor.getAttribute('href')).toBe(to);
      expect(click(anchor), to).toBe(false);
      expect(address()).toBe('/');
      page?.unmount();
    }
    expect(onClick).toHaveBeenCalledTimes(5);
  });

  it('writes no address that runs code', () => {
    for (const to of ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'vbscript:x']) {
      expect(link({ to }).hasAttribute('href'), to).toBe(false);
      page?.unmount();
    }
  });
});

describe('outside its place', () => {
  it('useRouter and Link need a Router', () => {
    const box = document.createElement('div');
    expect(() => render(h(Probe, null), box)).toThrow('pages: useRouter and <Link> need a <Router> above them');
    expect(() => render(h(Link, { to: '/' }), box)).toThrow('pages: useRouter and <Link> need a <Router> above them');
  });

  it('says that the server cannot render it', () => {
    vi.stubGlobal('document', undefined);
    expect(() => renderToString(h(Router, { routes }))).toThrow(`island with { hydrate: 'only' }`);
  });
});

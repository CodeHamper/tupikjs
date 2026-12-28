// @vitest-environment jsdom
import { Component, createContext, h } from 'preact';
import type { ComponentChildren } from 'preact';
import { useContext, useLayoutEffect, useState } from 'preact/hooks';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { Link, Router, useRouter } from '../router.js';
import type { LayoutComponent, LayoutProps, RouteDefinition, RouteProps, RouterProps, RouterState } from '../router.js';
import { mountRoute } from '../testing.js';
import type { MountedRoute } from '../testing.js';

let page: MountedRoute<RouterProps> | undefined;
let router: RouterState;
/** Mounts and unmounts, in order: `+Shell`, `-Shell`. */
let log: string[] = [];
const scrollTo = vi.fn();

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const html = (): string => page?.container.querySelector('[data-tupik-router]')?.innerHTML ?? '';
const find = <T extends HTMLElement = HTMLElement>(selector: string): T => page!.container.querySelector<T>(selector)!;

beforeEach(() => {
  history.replaceState(null, '', '/start');
  document.title = 'Before';
  document.body.replaceChildren();
  log = [];
  scrollTo.mockReset();
  vi.stubGlobal('scrollTo', scrollTo);
});

afterEach(() => {
  page?.unmount();
  page = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function useLog(name: string): void {
  useLayoutEffect(() => {
    log.push(`+${name}`);
    return () => void log.push(`-${name}`);
  }, []);
}

/** A layout with a counter in its state, a field the test types in, and the element it had at mount. */
function layout(name: string) {
  return function Layout({ children }: LayoutProps) {
    useLog(name);
    const [count, setCount] = useState(0);
    return h('div', { id: name }, h('button', { onClick: () => setCount((old) => old + 1) }, `${name} ${count}`), h('input', null), children);
  };
}

function screen(name: string) {
  return function Screen() {
    router = useRouter();
    useLog(name);
    return h('h1', null, name);
  };
}

const Shell = layout('Shell');
const Blog = layout('Blog');
const Admin = layout('Admin');

const routes: readonly RouteDefinition[] = [
  { pattern: '/', component: screen('Home'), layouts: [Shell], title: 'Home' },
  { pattern: '/blog', component: screen('Posts'), layouts: [Shell, Blog], title: 'Posts' },
  { pattern: '/blog/:slug', component: screen('Post'), layouts: [Shell, Blog] },
  { pattern: '/admin', component: screen('Panel'), layouts: [Shell, Admin] },
  { pattern: '/login', component: screen('Login') },
  { pattern: '/empty', component: screen('Empty'), layouts: [] },
  { pattern: '/bare', component: screen('Bare'), layouts: [Blog] },
];

function mount(route: string, props: Partial<RouterProps> = {}): void {
  page = mountRoute<RouterProps>(Router, { route, props: { routes, ...props } });
}

async function go(...args: Parameters<RouterState['navigate']>): Promise<void> {
  router.navigate(...args);
  await settle();
}

async function travel(move: () => void): Promise<void> {
  const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
  move();
  await arrived;
  await settle();
}

/** Leaves a mark in the state and in the DOM of a layout, and gives back its element. */
async function mark(name: string): Promise<HTMLElement> {
  find(`#${name} > button`).click();
  find<HTMLInputElement>(`#${name} > input`).value = `typed in ${name}`;
  await settle();
  return find(`#${name}`);
}

function expectKept(name: string, element: HTMLElement): void {
  expect(find(`#${name}`)).toBe(element);
  expect(find(`#${name} > button`).textContent).toBe(`${name} 1`);
  expect(find<HTMLInputElement>(`#${name} > input`).value).toBe(`typed in ${name}`);
}

describe('layouts of a route', () => {
  const tag = (name: string) => ({ children }: LayoutProps) => h(name, null, children);
  const view = (name: string) => () => h('p', null, name);

  it('nest from the first, outermost, to the last, around the screen', () => {
    const list = [{ pattern: '/', component: view('x'), layouts: [tag('main'), tag('section'), tag('article')] }];
    page = mountRoute<RouterProps>(Router, { route: '/', props: { routes: list } });
    expect(html()).toBe('<main><section><article><p>x</p></article></section></main>');
  });

  it('are optional, and a layout decides whether to show what is inside it', () => {
    const Closed = () => h('i', null, 'closed');
    const cases: [RouteDefinition['layouts'], string][] = [
      [[], '<p>x</p>'],
      [[tag('main'), Closed], '<main><i>closed</i></main>'],
      [[Closed, tag('main')], '<i>closed</i>'],
    ];
    for (const [layouts, expected] of cases) {
      page = mountRoute<RouterProps>(Router, { route: '/', props: { routes: [{ pattern: '/', component: view('x'), layouts: layouts! }] } });
      expect(html()).toBe(expected);
      page.unmount();
    }
    page = mountRoute<RouterProps>(Router, { route: '/', props: { routes: [{ pattern: '/', component: view('x') }] } });
    expect(html()).toBe('<p>x</p>');
  });

  it('receive the props of the current route and see it in useRouter, also when they stay mounted', async () => {
    let props: LayoutProps | undefined;
    let seen: RouterState | undefined;
    const Outer = (given: LayoutProps) => {
      props = given;
      return h('div', null, given.children);
    };
    const Inner = ({ children }: LayoutProps) => {
      seen = useRouter();
      return h('div', null, children);
    };
    const list = [
      { pattern: '/a/:id', component: screen('A'), layouts: [Outer, Inner] },
      { pattern: '/b/*path', component: screen('B'), layouts: [Outer, Inner] },
    ];
    page = mountRoute<RouterProps>(Router, { route: '/a/:id', params: { id: 'olá' }, query: { q: 1 }, hash: 'x', props: { routes: list } });
    const { children, ...given } = props!;
    expect(children).toBeDefined();
    expect(given).toEqual({ params: { id: 'olá' }, query: { q: '1' }, searchParams: new URLSearchParams('q=1'), pathname: '/a/ol%C3%A1', hash: '#x', url: '/a/ol%C3%A1?q=1#x' });
    expect(seen).toMatchObject({ pattern: '/a/:id', params: { id: 'olá' } });
    await go('/b/c/d?q=2');
    expect(props).toMatchObject({ params: { path: 'c/d' }, query: { q: '2' }, pathname: '/b/c/d', hash: '', url: '/b/c/d?q=2' });
    expect(seen).toMatchObject({ pattern: '/b/*path', params: { path: 'c/d' }, url: '/b/c/d?q=2' });
  });

  it('navigate with Link and navigate', async () => {
    const Menu = ({ children }: LayoutProps) => {
      const { navigate, pathname } = useRouter();
      return h('nav', null, h(Link, { to: '/b' }, 'B'), h('button', { onClick: () => navigate('/a') }, pathname), children);
    };
    const list = ['/a', '/b'].map((pattern) => ({ pattern, component: view(pattern), layouts: [Menu] }));
    page = mountRoute<RouterProps>(Router, { route: '/a', props: { routes: list } });
    find('a').click();
    await settle();
    expect(html()).toBe('<nav><a href="/b">B</a><button>/b</button><p>/b</p></nav>');
    find('button').click();
    await settle();
    expect(html()).toBe('<nav><a href="/b">B</a><button>/a</button><p>/a</p></nav>');
  });

  it('may be classes, or typed by a pattern, and take no other props', () => {
    class Frame extends Component<LayoutProps> {
      override render(): ComponentChildren {
        return h('main', null, this.props.children);
      }
    }
    const Project = ({ params, children }: LayoutProps<'/projects/:id'>) => h('section', { id: params.id }, children);
    expectTypeOf<LayoutProps>().toMatchTypeOf<RouteProps>();
    expectTypeOf<LayoutProps<'/projects/:id'>['params']>().toEqualTypeOf<{ readonly id: string }>();
    // @ts-expect-error a component that needs other props is not a layout
    const wrong: LayoutComponent = (props: { size: number }) => h('p', null, props.size);
    // @ts-expect-error a list, even of one
    const single: RouteDefinition = { pattern: '/', component: view('x'), layouts: Frame };
    expect([typeof wrong, single.pattern]).toEqual(['function', '/']);
    const list: readonly RouteDefinition[] = [{ pattern: '/projects/:id', component: view('x'), layouts: [Frame, Project] }];
    page = mountRoute<RouterProps>(Router, { route: '/projects/7', props: { routes: list } });
    expect(html()).toBe('<main><section id="7"><p>x</p></section></main>');
  });
});

describe('moving between routes with layouts', () => {
  it('keeps every shared layout and changes only the screen', async () => {
    mount('/blog');
    const shell = await mark('Shell');
    const blog = await mark('Blog');
    log = [];
    await go('/blog/a');
    expectKept('Shell', shell);
    expectKept('Blog', blog);
    expect(log).toEqual(['-Posts', '+Post']);
    await go('/blog', { replace: true });
    expectKept('Shell', shell);
    expectKept('Blog', blog);
    expect(log).toEqual(['-Posts', '+Post', '-Post', '+Posts']);
    expect(find('#Shell > #Blog > h1').textContent).toBe('Posts');
  });

  it('keeps the shared start and swaps the layouts after it', async () => {
    mount('/blog');
    const shell = await mark('Shell');
    log = [];
    await go('/admin');
    expectKept('Shell', shell);
    expect(page?.container.querySelector('#Blog')).toBeNull();
    expect(find('#Shell > #Admin > h1').textContent).toBe('Panel');
    expect([...log].sort()).toEqual(['+Admin', '+Panel', '-Blog', '-Posts']);
    // What was swapped out starts again.
    await go('/blog');
    expect(find('#Blog > button').textContent).toBe('Blog 0');
  });

  it('removes and adds the inner layouts of a shorter or longer list', async () => {
    mount('/blog');
    const shell = await mark('Shell');
    log = [];
    await go('/');
    expectKept('Shell', shell);
    expect(find('#Shell > h1').textContent).toBe('Home');
    expect([...log].sort()).toEqual(['+Home', '-Blog', '-Posts']);
    log = [];
    await go('/blog');
    expectKept('Shell', shell);
    expect([...log].sort()).toEqual(['+Blog', '+Posts', '-Home']);
  });

  it('removes every layout on a route without them, and mounts them again on the way back', async () => {
    for (const [path, name] of [['/login', 'Login'], ['/empty', 'Empty']] as const) {
      mount('/blog');
      await mark('Shell');
      log = [];
      await go(path);
      expect(html()).toMatch(new RegExp(`^<h1[^>]*>${name}</h1>$`));
      expect([...log].sort()).toEqual([`+${name}`, '-Blog', '-Posts', '-Shell']);
      await go('/');
      expect(find('#Shell > button').textContent).toBe('Shell 0');
      page?.unmount();
      log = [];
    }
  });

  it('does not keep a layout that changes depth', async () => {
    mount('/blog');
    await mark('Blog');
    log = [];
    await go('/bare');
    expect(find('#Blog > button').textContent).toBe('Blog 0');
    expect([...log].sort()).toEqual(['+Bare', '+Blog', '-Blog', '-Posts', '-Shell']);
  });

  it('keeps the shared layouts on back and forward', async () => {
    mount('/blog');
    const shell = await mark('Shell');
    const blog = await mark('Blog');
    await go('/blog/a');
    await travel(() => history.back());
    expect(find('#Blog > h1').textContent).toBe('Posts');
    expectKept('Blog', blog);
    await travel(() => history.forward());
    expect(find('#Blog > h1').textContent).toBe('Post');
    expectKept('Blog', blog);
    await go('/admin');
    await travel(() => history.back());
    expectKept('Shell', shell);
    expect(find('#Blog > button').textContent).toBe('Blog 0');
    expect(log.filter((entry) => entry.endsWith('Shell'))).toEqual(['+Shell']);
  });

  it('keeps the screen and the layouts between addresses of one route', async () => {
    mount('/blog/a');
    const shell = await mark('Shell');
    const blog = await mark('Blog');
    const title = find('h1');
    log = [];
    await go('/blog/b');
    await go('/blog/b?page=2#x');
    expectKept('Shell', shell);
    expectKept('Blog', blog);
    expect(find('h1')).toBe(title);
    expect(log).toEqual([]);
  });

  it('starts a screen again on another route with the same component, inside the same layouts', async () => {
    const Same = screen('Same');
    mount('/a', { routes: ['/a', '/b'].map((pattern) => ({ pattern, component: Same, layouts: [Shell] })) });
    const shell = await mark('Shell');
    log = [];
    await go('/b');
    expectKept('Shell', shell);
    expect(log).toEqual(['-Same', '+Same']);
  });

  it('keeps them when the app renders again with a new list of the same components', async () => {
    mount('/blog');
    const shell = await mark('Shell');
    log = [];
    page?.rerender({ routes: routes.map((route) => ({ ...route, layouts: [...(route.layouts ?? [])] })) });
    await go('/blog/a');
    expectKept('Shell', shell);
    expect(log).toEqual(['-Posts', '+Post']);
  });

  it('shares the context around the Router, and the context of a layout, with the screens', async () => {
    const User = createContext('nobody');
    const Theme = createContext({ dark: false, toggle: () => {} });
    const Themed = ({ children }: LayoutProps) => {
      const [dark, setDark] = useState(false);
      return h(Theme.Provider, { value: { dark, toggle: () => setDark((old) => !old) } }, h('header', null, useContext(User)), children);
    };
    const View = () => {
      router = useRouter();
      const { dark, toggle } = useContext(Theme);
      return h('button', { onClick: toggle }, `${router.pathname} ${useContext(User)} ${dark ? 'dark' : 'light'}`);
    };
    const list = ['/a', '/b'].map((pattern) => ({ pattern, component: View, layouts: [Themed] }));
    const App = () => h(User.Provider, { value: 'ana' }, h(Router, { routes: list }));
    const app = mountRoute(App, { route: '/a' });
    expect(app.container.textContent).toBe('ana/a ana light');
    app.container.querySelector('button')?.click();
    await settle();
    await go('/b');
    expect(app.container.textContent).toBe('ana/b ana dark');
    app.unmount();
  });
});

describe('an address without a route', () => {
  it('shows notFound without layouts', async () => {
    mount('/blog', { notFound: screen('Missing') });
    log = [];
    await go('/nothing');
    expect(html()).toMatch(/^<h1[^>]*>Missing<\/h1>$/);
    expect(log).toContain('-Shell');
    expect(router.pattern).toBeUndefined();
  });

  it('stays inside the shell with a catch-all route', async () => {
    const list = [...routes, { pattern: '/*path', component: screen('Lost'), layouts: [Shell] }];
    mount('/blog', { routes: list, notFound: screen('Missing') });
    const shell = await mark('Shell');
    await go('/nothing/here');
    expectKept('Shell', shell);
    expect(find('#Shell > h1').textContent).toBe('Lost');
    expect(router.params).toEqual({ path: 'nothing/here' });
    await go('/blog');
    expectKept('Shell', shell);
  });
});

describe('title, focus, scroll and unmount with layouts', () => {
  it('sets the title, focuses the heading of the screen inside the layouts and scrolls', async () => {
    mount('/');
    expect(document.title).toBe('Home');
    expect(document.activeElement).toBe(document.body);
    find<HTMLInputElement>('#Shell > input').focus();
    await go('/blog');
    expect(document.title).toBe('Posts');
    expect(document.activeElement).toBe(find('#Shell > #Blog > h1'));
    expect(scrollTo.mock.calls).toEqual([[0, 0]]);
    await go('/blog/a', { scroll: false });
    expect(document.title).toBe('Before');
    expect(document.activeElement?.textContent).toBe('Post');
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('leaves the focus in a field of a layout when only the query changes', async () => {
    mount('/blog');
    const field = find<HTMLInputElement>('#Shell > input');
    field.focus();
    await go('/blog?q=a');
    expect(document.activeElement).toBe(field);
  });

  it('takes the first heading, so a shell with its own h1 needs a titleSelector', async () => {
    const Branded = ({ children }: LayoutProps) => h('div', null, h('h1', null, 'Brand'), children);
    const view = (name: string) => () => {
      router = useRouter();
      return h('h2', { 'data-route-title': '' }, name);
    };
    const list = ['/a', '/b'].map((pattern) => ({ pattern, component: view(pattern), layouts: [Branded] }));
    page = mountRoute<RouterProps>(Router, { route: '/a', props: { routes: list } });
    await go('/b');
    expect(document.activeElement?.textContent).toBe('Brand');
    page.rerender({ routes: list, titleSelector: '[data-route-title]' });
    await go('/a');
    expect(document.activeElement?.textContent).toBe('/a');
  });

  it('cleans up the layouts, the listener and the title', async () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    mount('/blog');
    log = [];
    page?.unmount();
    expect([...log].sort()).toEqual(['-Blog', '-Posts', '-Shell']);
    expect(remove.mock.calls.filter(([type]) => type === 'popstate')).toHaveLength(1);
    expect(document.title).toBe('Before');
  });
});

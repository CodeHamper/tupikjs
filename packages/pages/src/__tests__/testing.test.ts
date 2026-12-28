// @vitest-environment jsdom
import { Component, h } from 'preact';
import type { ComponentChildren } from 'preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { href } from '../index.js';
import { mountRoute, routeUrl, setTestRoute } from '../testing.js';
import type { QueryValues } from '../testing.js';

const address = (): string => location.pathname + location.search + location.hash;

beforeEach(() => {
  history.replaceState({ from: 'before' }, '', '/old?a=1#h');
  document.body.innerHTML = '<p id="other">other</p>';
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Reads the address as a screen does, plus one prop. */
function Screen({ label = 'none' }: { label?: string }) {
  return h('main', null, `${location.pathname}|${location.search}|${label}`);
}

describe('routeUrl', () => {
  it('keeps a plain path', () => {
    expect(routeUrl({ route: '/' })).toBe('/');
    expect(routeUrl({ route: '/about' })).toBe('/about');
  });

  it('fills and encodes the parameters as href does', () => {
    for (const id of ['a b', 'a/b', 'a?b', 'a&b=c', 'a#b', 'olá ✓', '100%']) {
      const url = routeUrl({ route: '/users/:id/edit', params: { id } });
      expect(url).toBe(href('/users/:id/edit', { id }));
      expect(url).toBe(`/users/${encodeURIComponent(id)}/edit`);
    }
    expect(routeUrl({ route: '/docs/*path', params: { path: 'guide/get started' } })).toBe('/docs/guide/get%20started');
    expect(routeUrl({ route: '/docs/:slug.md', params: { slug: 'intro' } })).toBe('/docs/intro.md');
  });

  it('refuses a missing, empty, dot or non-string parameter with a TypeError', () => {
    expect(() => routeUrl({ route: '/users/:id' })).toThrow(new TypeError('pages: routeUrl of /users/:id is missing "id"'));
    expect(() => routeUrl({ route: '/users/:id', params: { id: '' } })).toThrow(TypeError);
    expect(() => routeUrl({ route: '/users/:id', params: { id: '..' } })).toThrow('refuses "id" set to ".."');
    // @ts-expect-error a parameter is a string
    expect(() => routeUrl({ route: '/docs/*path', params: { path: 7 } })).toThrow('pages: routeUrl of /docs/*path needs "path" as a string');
    // @ts-expect-error a present `undefined` is a missing parameter
    expect(() => routeUrl({ route: '/users/:id', params: { id: undefined } })).toThrow('is missing "id"');
  });

  it('refuses a route that is not a path', () => {
    for (const route of ['', 'about', ':id', 'https://example.com/']) {
      expect(() => routeUrl({ route, params: { id: '1' } })).toThrow('needs a route that starts with "/"');
    }
    // @ts-expect-error the route is required
    expect(() => routeUrl({})).toThrow(TypeError);
    expect(() => routeUrl({ route: '//example.com' })).toThrow('which is not a path');
    expect(() => routeUrl({ route: '/\\example.com' })).toThrow('which is not a path');
    expect(() => routeUrl({ route: '/*path', params: { path: '/example.com' } })).toThrow('which is not a path');
  });

  it('writes a query object in order, encoded, without the absent values', () => {
    const query: QueryValues = {
      q: 'a b&c=d', page: 2, open: false, tag: ['x', 'y', 1, true], none: undefined, nil: null, list: [], empty: '', 'k&=': 'ç+#?',
    };
    const url = routeUrl({ route: '/s', query });
    expect(url).toBe('/s?q=a%20b%26c%3Dd&page=2&open=false&tag=x&tag=y&tag=1&tag=true&empty=&k%26%3D=%C3%A7%2B%23%3F');
    const read = new URL(url, 'http://localhost').searchParams;
    expect(read.get('q')).toBe('a b&c=d');
    expect(read.getAll('tag')).toEqual(['x', 'y', '1', 'true']);
    expect(read.get('k&=')).toBe('ç+#?');
    expect(routeUrl({ route: '/s', query: {} })).toBe('/s');
    expect(routeUrl({ route: '/s', query: { none: undefined } })).toBe('/s');
  });

  it('refuses a query value it cannot write', () => {
    // @ts-expect-error not a value of a query
    expect(() => routeUrl({ route: '/s', query: { q: { a: 1 } } })).toThrow('pages: routeUrl query "q" must be a string');
    // @ts-expect-error not a value of a query
    expect(() => routeUrl({ route: '/s', query: { q: ['a', null] } })).toThrow(TypeError);
  });

  it('takes a written query with or without the "?"', () => {
    for (const query of ['a=1&b=%20', '?a=1&b=%20', '??a=1&b=%20']) expect(routeUrl({ route: '/s', query })).toBe('/s?a=1&b=%20');
    for (const query of ['', '?']) expect(routeUrl({ route: '/s', query })).toBe('/s');
    expect(routeUrl({ route: '/s', query: 'q=olá mundo#x\n' })).toBe('/s?q=ol%C3%A1%20mundo%23x%0A');
  });

  it('takes a hash with or without the "#", after the query', () => {
    for (const hash of ['top', '#top', '##top']) expect(routeUrl({ route: '/s', query: { a: 1 }, hash })).toBe('/s?a=1#top');
    for (const hash of ['', '#']) expect(routeUrl({ route: '/s', hash })).toBe('/s');
    expect(routeUrl({ route: '/s', hash: 'seção 1' })).toBe('/s#se%C3%A7%C3%A3o%201');
    expect(routeUrl({ route: '/s', hash: 'a%20b' })).toBe('/s#a%20b');
  });

  it('takes a query or hash written in the route, but not in both places', () => {
    expect(routeUrl({ route: '/s?a=1#top' })).toBe('/s?a=1#top');
    expect(routeUrl({ route: '/s?a=1', query: {}, hash: '' })).toBe('/s?a=1');
    expect(() => routeUrl({ route: '/s?a=1', query: { b: 2 } })).toThrow('already has a query or fragment');
    expect(() => routeUrl({ route: '/s#top', query: 'b=2' })).toThrow(TypeError);
    expect(() => routeUrl({ route: '/s?a=1', hash: 'top' })).toThrow(TypeError);
  });
});

describe('setTestRoute', () => {
  it('sets the address and puts the previous one back, once', () => {
    const back = vi.spyOn(history, 'back');
    const entries = history.length;
    const route = setTestRoute({ route: '/posts/:slug', params: { slug: 'a b' }, query: { tag: ['x', 'y'] }, hash: 'end' });
    expect(route.url).toBe('/posts/a%20b?tag=x&tag=y#end');
    expect([location.pathname, location.search, location.hash]).toEqual(['/posts/a%20b', '?tag=x&tag=y', '#end']);
    expect(history.state).toBeNull();
    route.restore();
    expect(address()).toBe('/old?a=1#h');
    expect(history.state).toEqual({ from: 'before' });
    history.replaceState(null, '', '/later');
    expect(() => route.restore()).not.toThrow();
    expect(address()).toBe('/later');
    expect(back).not.toHaveBeenCalled();
    expect(history.length).toBe(entries);
  });

  it('gives the address as location reads it', () => {
    const route = setTestRoute({ route: '/olá' });
    expect(route.url).toBe('/ol%C3%A1');
    expect(route.url).toBe(address());
    route.restore();
  });

  it('leaves the address alone when the route is refused', () => {
    expect(() => setTestRoute({ route: '/users/:id' })).toThrow('is missing "id"');
    expect(address()).toBe('/old?a=1#h');
  });
});

describe('mountRoute', () => {
  it('renders at the address, in a container of the body, and cleans both', () => {
    const page = mountRoute(Screen, { route: '/users/:id', params: { id: '7' }, query: { tab: 'log' } });
    expect(page.url).toBe('/users/7?tab=log');
    expect(page.container.parentNode).toBe(document.body);
    expect(document.body.textContent).toContain('/users/7|?tab=log|none');
    expect(page.container.querySelector('main')?.textContent).toBe('/users/7|?tab=log|none');
    page.unmount();
    expect(page.container.isConnected).toBe(false);
    expect(page.container.childNodes).toHaveLength(0);
    expect(document.body.innerHTML).toBe('<p id="other">other</p>');
    expect(address()).toBe('/old?a=1#h');
    history.replaceState(null, '', '/later');
    page.unmount();
    expect(address()).toBe('/later');
  });

  it('renders again with new props, or the last ones, at the same address', () => {
    const page = mountRoute(Screen, { route: '/s', props: { label: 'one' } });
    const main = page.container.querySelector('main');
    expect(main?.textContent).toBe('/s||one');
    page.rerender({ label: 'two' });
    expect(page.container.querySelector('main')).toBe(main);
    expect(main?.textContent).toBe('/s||two');
    page.rerender();
    expect(main?.textContent).toBe('/s||two');
    expect(address()).toBe('/s');
    page.unmount();
    expect(() => page.rerender({ label: 'three' })).toThrow('pages: mountRoute cannot rerender after unmount');
    expect(page.container.childNodes).toHaveLength(0);
  });

  it('empties a container it was given, without removing it', () => {
    const container = document.body.appendChild(document.createElement('section'));
    const page = mountRoute(Screen, { route: '/s', container });
    expect(page.container).toBe(container);
    expect(container.textContent).toBe('/s||none');
    expect(document.body.children).toHaveLength(2);
    page.unmount();
    expect(container.isConnected).toBe(true);
    expect(container.childNodes).toHaveLength(0);
    // The same element can be used again.
    const again = mountRoute(Screen, { route: '/t', container });
    expect(container.textContent).toBe('/t||none');
    // A late second unmount of the first screen does not touch the one now there.
    page.unmount();
    expect(container.textContent).toBe('/t||none');
    again.unmount();
  });

  it('refuses a container that is not an element before it changes the address', () => {
    // @ts-expect-error a selector is not an element
    expect(() => mountRoute(Screen, { route: '/s', container: '#other' })).toThrow('pages: mountRoute container must be an element');
    expect(address()).toBe('/old?a=1#h');
  });

  it('runs the cleanup of the component before the address goes back', () => {
    const seen: string[] = [];
    class Leaving extends Component {
      override componentWillUnmount(): void {
        seen.push(address());
      }
      override render(): ComponentChildren {
        return 'here';
      }
    }
    mountRoute(Leaving, { route: '/s' }).unmount();
    expect(seen).toEqual(['/s']);
  });

  it('cleans up and throws the error of a render', () => {
    const Broken = (): never => {
      throw new Error('broken screen');
    };
    expect(() => mountRoute(Broken, { route: '/s' })).toThrow('broken screen');
    expect(document.body.innerHTML).toBe('<p id="other">other</p>');
    expect(address()).toBe('/old?a=1#h');

    const container = document.body.appendChild(document.createElement('section'));
    expect(() => mountRoute(Broken, { route: '/s', container })).toThrow('broken screen');
    expect(container.isConnected).toBe(true);
    expect(container.childNodes).toHaveLength(0);
    expect(address()).toBe('/old?a=1#h');
  });

  it('cleans up when a later render throws', () => {
    const Fragile = ({ fail }: { fail: boolean }) => {
      if (fail) throw new Error('broken later');
      return h('i', null, 'fine');
    };
    const page = mountRoute(Fragile, { route: '/s', props: { fail: false } });
    expect(() => page.rerender({ fail: true })).toThrow('broken later');
    expect(page.container.isConnected).toBe(false);
    expect(address()).toBe('/old?a=1#h');
    expect(() => page.unmount()).not.toThrow();
  });

  it('restores everything when the component throws while it unmounts, and reports the render first', () => {
    class Stuck extends Component<{ fail?: boolean }> {
      override componentWillUnmount(): void {
        throw new Error('stuck');
      }
      override render(): ComponentChildren {
        if (this.props.fail === true) throw new Error('broken render');
        return 'here';
      }
    }
    const page = mountRoute(Stuck, { route: '/s' });
    expect(() => page.unmount()).toThrow('stuck');
    expect(page.container.isConnected).toBe(false);
    expect(address()).toBe('/old?a=1#h');

    const other = mountRoute(Stuck, { route: '/s' });
    expect(() => other.rerender({ fail: true })).toThrow('broken render');
    expect(other.container.isConnected).toBe(false);
    expect(address()).toBe('/old?a=1#h');
  });

  it('asks for the props a component requires, at compile time', () => {
    const Needs = ({ id }: { id: string }) => h('b', null, id);
    const check = (): void => {
      mountRoute(Needs, { route: '/s', props: { id: 'a' } });
      mountRoute(() => null, { route: '/s' });
      // @ts-expect-error `id` is required
      mountRoute(Needs, { route: '/s' });
      // @ts-expect-error `id` is a string
      mountRoute(Needs, { route: '/s', props: { id: 7 } });
      // @ts-expect-error `id` is a string
      mountRoute(Needs, { route: '/s', props: { id: 'a' } }).rerender({ id: 7 });
    };
    expect(check).toBeTypeOf('function');
  });
});

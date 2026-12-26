import { describe, expect, it, vi } from 'vitest';
import { createDeepLinks } from '../index.js';
import type { LinkingLike } from '../index.js';
import { deferred, flush } from './support.js';

const links = createDeepLinks({
  prefixes: ['acme://', 'https://app.acme.com', 'exp://192.168.0.2:8081/--/'],
  routes: {
    home: '/',
    order: { path: '/orders/:id', query: ['tab'] },
    file: { path: '/files/:name', params: { name: /[a-z]+\.pdf/g } },
    invite: '/teams/:team/invites/:code',
    settings: '/orders/settings',
  },
});

describe('parse', () => {
  it.each([
    ['acme://orders/42', 'order', { id: '42' }],
    ['ACME://orders/42/', 'order', { id: '42' }],
    ['acme:///orders/42#top', 'order', { id: '42' }],
    ['https://APP.acme.com/orders/a_B-1', 'order', { id: 'a_B-1' }],
    ['exp://192.168.0.2:8081/--/orders/42', 'order', { id: '42' }],
    ['acme://', 'home', {}],
    ['https://app.acme.com', 'home', {}],
    ['https://app.acme.com?x=1', 'home', {}],
    ['acme://files/bill.pdf', 'file', { name: 'bill.pdf' }],
    ['acme://teams/t1/invites/c%31', 'invite', { team: 't1', code: 'c1' }],
  ])('accepts %s', (url, name, params) => {
    // Twice: a pattern with the g flag must not remember its last match.
    for (let time = 0; time < 2; time += 1) expect(links.parse(url)).toEqual({ ok: true, link: { name, params, query: {} } });
  });

  it.each([
    ['acme://orders/42 ', 'malformed'],
    ['acme://orders\\42', 'malformed'],
    ['acme://orders/42\n', 'malformed'],
    ['acme://orders/%E0%A4%A', 'malformed'],
    [`acme://orders/${'1'.repeat(3000)}`, 'malformed'],
    ['', 'prefix'],
    ['other://orders/42', 'prefix'],
    ['http://app.acme.com/orders/42', 'prefix'],
    ['https://app.acme.com.evil.test/orders/42', 'prefix'],
    ['https://app.acme.com@evil.test/orders/42', 'prefix'],
    ['https://app.acme.com:8443/orders/42', 'prefix'],
    ['acme://admin', 'route'],
    ['acme://orders', 'route'],
    ['acme://orders/42/delete', 'route'],
    ['acme://orders/..', 'param'],
    ['acme://orders/%2E%2E', 'param'],
    ['acme://orders/a%2Fb', 'param'],
    ['acme://orders/<script>', 'param'],
    [`acme://orders/${'1'.repeat(129)}`, 'param'],
    ['acme://files/bill.pdf.exe', 'param'],
  ])('refuses %j as %s', (url, reason) => {
    expect(links.parse(url)).toEqual({ ok: false, reason });
  });

  it('refuses what is not text', () => {
    expect(links.parse(undefined as unknown as string)).toEqual({ ok: false, reason: 'malformed' });
  });

  it('keeps only the query parameters on the list, first value each', () => {
    const query = (search: string) => {
      const result = links.parse(`acme://orders/42?${search}`);
      return result.ok ? result.link.query : undefined;
    };
    expect(query('tab=a+b&tab=c&redirect=https://evil.test&__proto__=1')).toEqual({ tab: 'a b' });
    expect(query('tab')).toEqual({ tab: '' });
    expect(query('tab=%E0%A4%A&%E0%A4%A=1')).toEqual({});
    expect(query(`tab=${'x'.repeat(513)}`)).toEqual({});
  });

  it('goes on to a later route when a param is refused', () => {
    const both = createDeepLinks({ prefixes: ['acme://'], routes: { number: { path: '/a/:id', params: { id: /\d+/ } }, word: '/a/:word' } });
    expect(both.parse('acme://a/x')).toMatchObject({ ok: true, link: { name: 'word' } });
  });
});

describe('configuration', () => {
  it.each(['http://app.acme.com', 'javascript://x', 'file://', 'https://', 'https://u@app.acme.com', 'acme', 'acme://?x'])('refuses the prefix %s', (prefix) => {
    expect(() => createDeepLinks({ prefixes: [prefix], routes: {} })).toThrow(/Invalid deep link prefix/);
  });

  it('refuses a relative path and a wildcard', () => {
    expect(() => createDeepLinks({ prefixes: ['acme://'], routes: { a: 'orders' } })).toThrow(/must start with/);
    expect(() => createDeepLinks({ prefixes: ['acme://'], routes: { a: '/files/*rest' } })).toThrow(/wildcard/);
  });
});

describe('dispatch', () => {
  const calls: unknown[] = [];
  const handlers = {
    home: () => 'home',
    order: ({ params, query }: { params: { id: string }; query: { tab?: string } }) => { calls.push(params.id, query.tab); return 'order'; },
    file: () => 'file',
    invite: () => 'invite',
    settings: () => 'settings',
  };

  it('calls the handler of the route, with typed params', () => {
    expect(links.dispatch('acme://orders/42?tab=items', handlers)).toBe('order');
    expect(calls).toEqual(['42', 'items']);
    links.dispatch('acme://orders/1', {
      ...handlers,
      // @ts-expect-error: the route has no param `slug`.
      order: ({ params }) => String(params.slug),
    });
  });

  it('calls nothing for a refused link', () => {
    calls.length = 0;
    expect(links.dispatch('acme://admin', handlers)).toBeUndefined();
    expect(calls).toEqual([]);
  });
});

describe('listen', () => {
  function linking(initial: Promise<string | null>) {
    let listener: ((event: { url: string }) => void) | undefined;
    const fake: LinkingLike = {
      getInitialURL: vi.fn(() => initial),
      addEventListener: (_type, next) => { listener = next; return { remove: () => { listener = undefined; } }; },
    };
    return { fake, open: (url: string) => listener?.({ url }), listening: () => listener !== undefined, raw: () => listener };
  }
  const create = () => createDeepLinks({ prefixes: ['acme://'], routes: { order: '/orders/:id' } });

  it('delivers the first link once, even when the screen mounts twice', async () => {
    const gate = deferred<string | null>();
    const system = linking(gate.promise);
    const own = create();
    const first = vi.fn();
    const second = vi.fn();
    own.listen(system.fake, first)();
    const stop = own.listen(system.fake, second);
    gate.resolve('acme://orders/1');
    await flush();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    stop();
    own.listen(system.fake, second);
    await flush();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('delivers later links, reports the refused ones and stops', async () => {
    const system = linking(Promise.resolve(null));
    const onLink = vi.fn();
    const onRefused = vi.fn();
    const stop = create().listen(system.fake, onLink, onRefused);
    await flush();
    system.open('acme://orders/7');
    system.open('acme://admin');
    expect(onLink).toHaveBeenCalledWith({ name: 'order', params: { id: '7' }, query: {} });
    expect(onRefused).toHaveBeenCalledWith('route');
    const late = system.raw();
    stop();
    expect(system.listening()).toBe(false);
    late?.({ url: 'acme://orders/8' });
    expect(onLink).toHaveBeenCalledTimes(1);
  });

  it('ignores a refused link without a callback and reports a failure of the system', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const system = linking(Promise.reject(new Error('no url')));
    create().listen(system.fake, () => undefined);
    system.open('acme://admin');
    await flush();
    expect(report).toHaveBeenCalledExactlyOnceWith(new Error('no url'));
    report.mockRestore();
  });
});

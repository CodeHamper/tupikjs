import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createContext } from '../context.js';
import { createModule } from '../module.js';

const queryOf = (url: string): Record<string, string | string[]> => ({ ...(createContext<Record<string, unknown>>({ req: { url, method: 'GET', headers: new Headers() } as never, deps: {} }).query as Record<string, string | string[]>) });

/** O que `new URL(url).searchParams` devolvia antes, como referência. */
function viaUrl(url: string): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [key, value] of new URL(url).searchParams) {
    const current = out[key];
    out[key] = current === undefined ? value : Array.isArray(current) ? [...current, value] : [current, value];
  }
  return out;
}

describe('query parsing', () => {
  const urls = [
    'http://localhost/',
    'http://localhost/?',
    'http://localhost/p?a=1&b=2&a=3',
    'http://localhost/p?q=a+b&r=%C3%A7%20x&empty=&flag',
    'http://localhost/p?name=Jo%C3%A3o&raw=café au lait',
    'http://localhost/p?a=1#frag?b=2',
    'http://localhost/p?x=%ZZ&y=%',
  ];
  for (const url of urls) {
    it(`matches new URL().searchParams for ${url}`, () => {
      expect(queryOf(url)).toEqual(viaUrl(url));
    });
  }

  it('reads the query of a relative request URL', () => {
    expect(queryOf('/p?a=1&a=2')).toEqual({ a: ['1', '2'] });
  });
});

describe('request method', () => {
  it('routes a lowercase method like its uppercase form', async () => {
    const app = createApp().register(createModule('', { access: 'public' }).patch('/x', { handler: () => 'ok' }).get('/x', { handler: () => 'got' }));
    const call = (method: string) => app.fetch({ url: 'http://localhost/x', method, headers: new Headers() } as never);
    expect(await (await call('patch')).text()).toBe('ok');
    expect(await (await call('get')).text()).toBe('got');
    expect(await (await call('GET')).text()).toBe('got');
  });
});

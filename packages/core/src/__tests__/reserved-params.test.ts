import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';

describe('the reserved route parameter name', () => {
  it('fails the registration instead of dropping the value of the parameter', async () => {
    for (const [path, kind] of [['/:__proto__', 'parameter'], ['/*__proto__', 'wildcard']] as const) {
      const app = createApp();
      const module = createModule('/items', { access: 'public' }).get(path, { handler: (ctx) => ({ keys: Object.keys(ctx.params) }) });
      expect(() => app.register(module)).toThrow('Invalid ' + kind + ' name "__proto__" in route "/items' + path + '": reserved or malformed');
      expect((await app.fetch(new Request('http://localhost/items/abc'))).status).toBe(404);
    }
  });

  it('gives the handler every other parameter as an own key', async () => {
    const app = createApp().register(
      createModule('/orgs', { access: 'public' }).get('/:id/users/:user_id/:toString', { handler: (ctx) => ({ entries: Object.entries(ctx.params) }) }),
    );
    const response = await app.fetch(new Request('http://localhost/orgs/1/users/2/x'));
    expect(await response.json()).toEqual({ entries: [['id', '1'], ['user_id', '2'], ['toString', 'x']] });
  });

  it('keeps `constructor` and `prototype` as ordinary names of parameters and wildcards', async () => {
    for (const name of ['constructor', 'prototype']) {
      const app = createApp().register(
        createModule('', { access: 'public' })
          .get('/p/:' + name, { handler: (ctx) => ({ entries: Object.entries(ctx.params) }) })
          .get('/w/*' + name, { handler: (ctx) => ({ entries: Object.entries(ctx.params) }) }),
      );
      expect(await (await app.fetch(new Request('http://localhost/p/7'))).json()).toEqual({ entries: [[name, '7']] });
      expect(await (await app.fetch(new Request('http://localhost/w/a/b'))).json()).toEqual({ entries: [[name, 'a/b']] });
    }
  });
});

import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';

describe('reserved route parameter names', () => {
  it('fails the registration instead of dropping the value of the parameter', async () => {
    for (const name of ['__proto__', 'constructor', 'prototype']) {
      const app = createApp();
      const module = createModule('/items', { access: 'public' }).get('/:' + name, { handler: (ctx) => ({ keys: Object.keys(ctx.params) }) });
      expect(() => app.register(module)).toThrow('Invalid parameter name "' + name + '" in route "/items/:' + name + '": reserved or malformed');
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
});

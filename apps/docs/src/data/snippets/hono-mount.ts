import { Hono } from 'hono';
import { createApp, createModule } from '@tupik/core';
import { toHono, tupikHandler } from '@tupik/hono';
import * as s from '@tupik/schema/builders';

const users = createModule('/users')
  .access('public')
  .get('/:id', { schema: { params: s.object({ id: s.string() }) }, handler: (ctx) => ({ id: ctx.params.id }) });

const v2 = createApp().register(users);

const hono = new Hono();
hono.route('/v2', toHono(v2)); // «GET /v2/users/7: Tupik sees /users/7|GET /v2/users/7: o Tupik vê /users/7»
hono.all('/v3/*', tupikHandler(v2, { basePath: '/v3' })); // «same, with a pattern|o mesmo, com padrão»

export default hono;

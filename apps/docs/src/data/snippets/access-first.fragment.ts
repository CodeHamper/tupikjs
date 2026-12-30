import { createApp, createModule } from '@tupik/core';

const orders = createModule('/orders')
  // «anonymous with an invalid body: 401, the body is not read|anônimo com corpo inválido: 401, o corpo nem é lido»
  .post('/', { access: 'authenticated', schema: { body: OrderInput }, handler: (ctx) => ({ by: ctx.principal.id }) })
  // «auth: 'optional' keeps the default order: an invalid body gets 400|auth: 'optional' mantém a ordem padrão: corpo inválido recebe 400»
  .post('/quote', { access: { auth: 'optional' }, schema: { body: QuoteInput }, handler: (ctx) => quote(ctx.body) });

const app = createApp({ accessFirst: true, authenticate: (ctx) => findUser(ctx.req.headers.get('authorization')) })
  .register(orders);

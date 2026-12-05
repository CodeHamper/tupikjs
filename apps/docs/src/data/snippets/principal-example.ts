import { createModule } from '@tupik/core';
import { rateLimit } from '@tupik/middleware';

interface User {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const orders = createModule('/orders')
  // «authenticate runs here, once; access reuses the result|o authenticate roda aqui, uma vez; o access reaproveita o resultado»
  .use(rateLimit({ windowMs: 60_000, limit: 30, keyGenerator: async (ctx) => (await ctx.getPrincipal())?.id }))
  .post('/', { access: 'authenticated', handler: (ctx) => ({ by: ctx.principal.id }) });

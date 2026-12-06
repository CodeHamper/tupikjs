import { createModule } from '@tupik/core';
import { getEnv } from '@tupik/edge';
import { withEnv } from '@tupik/env';
import { env, type Vars } from './env';

const health = createModule().get('/health', {
  access: 'public',
  handler: (ctx) => ({ mode: getEnv<Vars>(ctx).MODE }),
});

export default {
  fetch: withEnv(env, (request, vars, ctx: ExecutionContext) => app.fetch(request, vars, ctx)),
};

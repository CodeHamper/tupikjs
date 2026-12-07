export const worker = `import { createApp, createModule } from '@tupik/core';
import { createEdgeWorker, getEnv } from '@tupik/edge';

interface Env {
  GREETING: string;
}

const routes = createModule().get('/', {
  access: 'public',
  handler: (ctx) => ({ message: getEnv<Env>(ctx).GREETING }),
});

export default createEdgeWorker<Env>(createApp().register(routes));`;

export const events = `import { createApp, createModule } from '@tupik/core';
import { createEdgeWorker, getEnv } from '@tupik/edge';

interface Report {
  userId: string;
}

interface Env {
  REPORTS: { send(body: Report): Promise<void> };
}

const routes = createModule().post('/reports', {
  access: 'authenticated',
  handler: async (ctx) => {
    await getEnv<Env>(ctx).REPORTS.send({ userId: ctx.principal.id });
    return ctx.status(202).json({ queued: true });
  },
});

export default createEdgeWorker<Env>(createApp().register(routes), {
  // «Cron Trigger: the cron string comes from wrangler.jsonc|Cron Trigger: a string cron vem do wrangler.jsonc»
  scheduled: async (controller, env) => {
    await env.REPORTS.send({ userId: \`cron:\${controller.cron}\` });
  },
  // «ack on success, retry after 30 s on error|ack no sucesso, retry depois de 30 s no erro»
  queue: {
    retryDelaySeconds: 30,
    message: async (report: Report) => {
      await buildReport(report.userId);
    },
  },
  // «Email Routing: refuse mail sent to this address|Email Routing: recusa e-mail enviado a este endereço»
  email: (message) => message.setReject('This address does not accept mail'),
});`;

export const edgeCacheCode = `import { createModule } from '@tupik/core';
import { edgeCache } from '@tupik/middleware';

const catalog = createModule('/catalog')
  .use(edgeCache({ maxAge: 300 }))
  .get('/products/:id', { access: 'public', handler: (ctx) => getProduct(ctx.params.id) });`;

export const d1Sessions = `const catalog = createModule('/catalog').get('/products', {
  access: 'public',
  handler: async (ctx) => {
    const env = getEnv<Env>(ctx);
    const session = env.DB.withSession(ctx.req.headers.get('x-d1-bookmark') ?? 'first-unconstrained');
    const { results } = await session.prepare('SELECT id, name FROM products').all();
    ctx.header('x-d1-bookmark', session.getBookmark() ?? '');
    return { products: results };
  },
});`;

export const placement = `{ "placement": { "mode": "smart" } }`;

export const deno = `import { createApp, createModule } from 'npm:@tupik/core';
import { toEdgeHandler } from 'npm:@tupik/edge';

const app = createApp().register(
  createModule().get('/', { access: 'public', handler: () => ({ hello: 'deno' }) }),
);

// «ctx.runtime.env here is Deno's ServeHandlerInfo; read config with Deno.env|aqui ctx.runtime.env é o ServeHandlerInfo do Deno; leia config com Deno.env»
Deno.serve({ port: 8000 }, toEdgeHandler(app));`;

export const denoSmoke = `pnpm --filter @tupik/core --filter @tupik/edge build
pnpm --filter @tupik/edge smoke:deno   # npx -y deno@2.9.6 run ... scripts/smoke-deno.ts`;

export const fastly = `import { env } from 'fastly:env';
import { createApp, createModule } from '@tupik/core';
import { toEdgeHandler } from '@tupik/edge';

const app = createApp().register(
  createModule().get('/', { access: 'public', handler: () => ({ host: env('FASTLY_HOSTNAME') }) }),
);
const handler = toEdgeHandler(app);

// «no env on Fastly; the FetchEvent becomes ctx.runtime.executionCtx|sem env no Fastly; o FetchEvent vira ctx.runtime.executionCtx»
addEventListener('fetch', (event) => event.respondWith(handler(event.request, undefined, event)));`;

export const fastlySmoke = `pnpm --filter @tupik/core --filter @tupik/edge build
pnpm --filter @tupik/edge smoke:fastly   # js-compute-runtime + fastly compute serve (Viceroy)`;

export const bun = `import { createApp, createModule } from '@tupik/core';
import { createBunHandler, serveBun } from '@tupik/bun';

const app = createApp().register(
  createModule().get('/', { access: 'public', handler: () => ({ ok: true }) }),
);

serveBun(app, { port: 3000 });

// «or, with full control over Bun.serve:|ou, com controle total do Bun.serve:»
Bun.serve({ port: 3001, fetch: createBunHandler(app) });`;

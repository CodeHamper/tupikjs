import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { createApp, createModule } from '@tupik/core';
import { createEdgeWorker, getEnv } from '@tupik/edge';

interface Env {
  readonly DB: D1Database;
  readonly GREETING?: string;
}

const app = createApp().register(
  createModule().get('/', {
    access: 'public',
    handler: (ctx) => ({ greeting: getEnv<Env>(ctx).GREETING ?? 'hello' }),
  }),
);

export default createEdgeWorker<Env>(app, {
  // Cron Triggers
  scheduled: async (controller, env) => {
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(controller.scheduledTime).run();
  },
  // acked when it resolves, retried when it throws
  queue: {
    message: async (job: { to: string }, message, env) => sendEmail(env, job),
    retryDelaySeconds: 60,
  },
});`;

export const edge: PackageLanding = {
  slug: 'edge',
  name: '@tupik/edge',
  icon: 'globe',
  tagline: l('One fetch handler for Cloudflare Workers, Deno and Fastly Compute.', 'Um handler fetch para Cloudflare Workers, Deno e Fastly Compute.'),
  title: l('The same app ', 'O mesmo app '),
  accent: l('on three edges.', 'em três edges.'),
  lead: l(
    'Expose the app as a fetch handler. On Workers, `env` and `ctx` reach your handlers as `ctx.runtime`, and cron, queue and email events live in the same module.',
    'Exponha o app como um handler fetch. No Workers, `env` e `ctx` chegam aos seus handlers em `ctx.runtime`, e os eventos de cron, fila e e-mail ficam no mesmo módulo.',
  ),
  description: l(
    'Edge adapter for Tupik: toEdgeHandler and createEdgeWorker for Cloudflare Workers, Deno and Fastly Compute, with typed bindings and scheduled, queue and email handlers.',
    'Adaptador edge do Tupik: toEdgeHandler e createEdgeWorker para Cloudflare Workers, Deno e Fastly Compute, com bindings tipados e handlers de scheduled, queue e email.',
  ),
  install: 'npm i @tupik/edge',
  docs: { label: l('Read the Edge and Bun guide', 'Ler o guia de Edge e Bun'), href: '/docs/edge-bun/' },
  facts: [
    { value: l('3', '3'), label: l('runtimes verified by real smoke tests', 'runtimes verificados por smoke test real') },
    { value: l('4', '4'), label: l('Worker events: fetch, cron, queue, email', 'eventos do Worker: fetch, cron, fila, e-mail') },
    { value: l('0', '0'), label: l('conversions between request and app', 'conversões entre requisição e app') },
    { value: l('0', '0'), label: l('dependency on @cloudflare/workers-types', 'dependência de @cloudflare/workers-types') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What the adapter does', 'O que o adaptador faz'),
      title: l('A Worker module, not a wrapper', 'Um módulo de Worker, não um invólucro'),
      lead: l('The request goes straight into the app. The adapter only wires the events around it.', 'A requisição entra direto no app. O adaptador só liga os eventos em volta.'),
    },
    items: [
      {
        id: 'runtimes',
        icon: 'globe',
        wide: true,
        title: l('Workers, Deno and Fastly, checked', 'Workers, Deno e Fastly, conferidos'),
        text: l(
          'Verified on Cloudflare Workers in production, on Deno 2.9.6 and on Fastly Compute through Viceroy 0.23.0. The smoke test covers public and authenticated routes, 401, 404, 405 and a validated JSON body.',
          'Verificado no Cloudflare Workers em produção, no Deno 2.9.6 e no Fastly Compute pelo Viceroy 0.23.0. O smoke test cobre rotas públicas e autenticadas, 401, 404, 405 e um corpo JSON validado.',
        ),
      },
      {
        id: 'bindings',
        icon: 'key',
        title: l('Typed bindings', 'Bindings tipados'),
        text: l('`getEnv<Env>(ctx)` gives you D1, KV and secrets with your own type, inside any handler.', '`getEnv<Env>(ctx)` entrega D1, KV e segredos com o seu tipo, dentro de qualquer handler.'),
      },
      {
        id: 'events',
        icon: 'calendar',
        title: l('Cron, queue and email', 'Cron, fila e e-mail'),
        text: l(
          '`createEdgeWorker` exports `fetch` plus only the `scheduled`, `queue` and `email` handlers you pass.',
          'O `createEdgeWorker` exporta o `fetch` e só os handlers `scheduled`, `queue` e `email` que você passar.',
        ),
      },
      {
        id: 'queue',
        icon: 'inbox',
        title: l('One message at a time', 'Uma mensagem por vez'),
        text: l(
          'A `QueueConsumer` acks each message on success and retries it on error, with `retryDelaySeconds`. Pass a function to handle the whole batch yourself.',
          'Um `QueueConsumer` dá ack em cada mensagem no sucesso e retry no erro, com `retryDelaySeconds`. Passe uma função para cuidar do lote inteiro.',
        ),
      },
      {
        id: 'logs',
        icon: 'eye-off',
        title: l('Failures without the payload', 'Falhas sem o conteúdo'),
        text: l(
          'A failed message is logged with the error name and message id only, never its body, which can carry personal data or tokens.',
          'Uma mensagem que falha é registrada só com o nome do erro e o id, nunca com o corpo, que pode trazer dado pessoal ou token.',
        ),
      },
      {
        id: 'types',
        icon: 'file-text',
        title: l('Structural types', 'Tipos estruturais'),
        text: l(
          '`ScheduledControllerLike`, `MessageBatchLike` and `ForwardableEmailMessageLike` describe the Cloudflare objects without importing their package.',
          '`ScheduledControllerLike`, `MessageBatchLike` e `ForwardableEmailMessageLike` descrevem os objetos do Cloudflare sem importar o pacote deles.',
        ),
      },
      {
        id: 'fastly',
        icon: 'compass',
        wide: true,
        title: l('Runtime quirks, written down', 'Particularidades de cada runtime, documentadas'),
        text: l(
          'Deno passes `ServeHandlerInfo` as the second argument, so read config with `Deno.env`. Fastly only dispatches the `fetch` event: use `addEventListener`, pass the `FetchEvent` and its `waitUntil` becomes `ctx.runtime.executionCtx`.',
          'O Deno passa o `ServeHandlerInfo` como segundo argumento, então leia a configuração com `Deno.env`. O Fastly só dispara o evento `fetch`: use `addEventListener`, passe o `FetchEvent` e o `waitUntil` dele vira `ctx.runtime.executionCtx`.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('HTTP, cron and queue in one Worker', 'HTTP, cron e fila num Worker só'),
      lead: l('Cloudflare never sees a handler the Worker does not have.', 'O Cloudflare nunca vê um handler que o Worker não tem.'),
    },
    points: [
      l('Deno: `Deno.serve(toEdgeHandler(app))`.', 'Deno: `Deno.serve(toEdgeHandler(app))`.'),
      l('Pass `onError(error, { queue, messageId, attempts })` to report failures elsewhere.', 'Passe `onError(error, { queue, messageId, attempts })` para mandar as falhas a outro lugar.'),
      l('Pair it with `edgeCache` from `@tupik/middleware` for public reads.', 'Combine com o `edgeCache` do `@tupik/middleware` para leituras públicas.'),
    ],
    code: usage,
    label: 'worker.ts',
  },
  cta: {
    title: l('Deploy the app where your users are', 'Publique o app perto de quem usa'),
    lead: l('Install it, export `createEdgeWorker(app)` and deploy with your usual tool.', 'Instale, exporte `createEdgeWorker(app)` e publique com a ferramenta de sempre.'),
  },
};

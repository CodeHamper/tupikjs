import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P } from '../../components/framework-docs/prose.js';
import { WorkerEventsList } from '../../components/framework-docs/edge-bun-sections.js';
import { d1Sessions, edgeCacheCode, events, placement, worker } from '../../components/framework-docs/edge-bun-code.js';

export function CloudflareSections() {
  return (
    <>
      <h2>Cloudflare Workers</h2>
      <P
        en={
          <>
            <code>createEdgeWorker(app)</code> exports <code>{'{ fetch(request, env, ctx) }'}</code>. Bindings reach
            handlers through <code>ctx.runtime</code>; <code>getEnv&lt;Env&gt;(ctx)</code> gives typed access and throws
            if the runtime did not provide <code>env</code>.
          </>
        }
        pt={
          <>
            <code>createEdgeWorker(app)</code> exporta <code>{'{ fetch(request, env, ctx) }'}</code>. Os bindings chegam
            aos handlers em <code>ctx.runtime</code>; <code>getEnv&lt;Env&gt;(ctx)</code> dá acesso tipado e lança um erro
            se o runtime não forneceu <code>env</code>.
          </>
        }
      />
      <CodeBlock code={worker} label="worker.ts" />
      <P
        en={
          <>
            To validate bindings and secrets before the first request, wrap the worker with <code>withEnv</code> from
            <a href="/docs/env/">
              <code>@tupik/env</code>
            </a>
            .
          </>
        }
        pt={
          <>
            Para validar bindings e segredos antes da primeira requisição, envolva o worker com o <code>withEnv</code> do
            <a href="/docs/env/">
              <code>@tupik/env</code>
            </a>
            .
          </>
        }
      />

      <h2>
        <T en="Cron, queues and email" pt="Cron, filas e e-mail" />
      </h2>
      <P
        en={
          <>
            <code>createEdgeWorker&lt;Env&gt;(app, {'{ scheduled, queue, email }'})</code> adds the other Worker events
            next to <code>fetch</code>. Only the handlers you pass are exported, so Cloudflare never sees an event the
            Worker does not handle. Each one receives the typed <code>env</code> and the execution context.
          </>
        }
        pt={
          <>
            <code>createEdgeWorker&lt;Env&gt;(app, {'{ scheduled, queue, email }'})</code> adiciona os outros eventos do
            Worker ao <code>fetch</code>. Só os handlers passados são exportados, então a Cloudflare nunca vê um evento
            que o Worker não trata. Cada um recebe o <code>env</code> tipado e o contexto de execução.
          </>
        }
      />
      <WorkerEventsList />
      <CodeBlock code={events} label="worker.ts" />
      <P
        en={
          <>
            Types: <code>EdgeWorker</code>, <code>EdgeWorkerHandlers</code>, <code>QueueConsumer</code>,{' '}
            <code>QueueFailure</code>, <code>ScheduledControllerLike</code>, <code>MessageBatchLike</code>,{' '}
            <code>MessageLike</code> and <code>ForwardableEmailMessageLike</code>. They are structural subsets of the
            Cloudflare types, so the package does not depend on <code>@cloudflare/workers-types</code>.
          </>
        }
        pt={
          <>
            Tipos: <code>EdgeWorker</code>, <code>EdgeWorkerHandlers</code>, <code>QueueConsumer</code>,{' '}
            <code>QueueFailure</code>, <code>ScheduledControllerLike</code>, <code>MessageBatchLike</code>,{' '}
            <code>MessageLike</code> e <code>ForwardableEmailMessageLike</code>. São subconjuntos estruturais dos tipos
            da Cloudflare, então o pacote não depende de <code>@cloudflare/workers-types</code>.
          </>
        }
      />

      <h2>
        <T en="Cloudflare: cache, D1 replicas and placement" pt="Cloudflare: cache, réplicas do D1 e placement" />
      </h2>
      <P
        en={
          <>
            Three platform features cut latency more than any per-request micro-optimization. The first is the edge
            cache:{' '}
            <a href="/docs/middleware/edge-cache/">
              <code>edgeCache</code>
            </a>{' '}
            answers repeated public reads from <code>caches.default</code> without running the handler, and decides by
            what the route declares (public access without authentication, no personal, health or secret response
            fields, no credentials on the request). The Cache API only works on a custom domain or route; on{' '}
            <code>*.workers.dev</code> it stores nothing.
          </>
        }
        pt={
          <>
            Três recursos da plataforma reduzem a latência mais do que qualquer microajuste por requisição. O primeiro é o
            cache na borda: o{' '}
            <a href="/docs/middleware/edge-cache/">
              <code>edgeCache</code>
            </a>{' '}
            responde leituras públicas repetidas pelo <code>caches.default</code> sem rodar o handler, e decide pelo que
            a rota declara (acesso público sem autenticação, sem campo pessoal, de saúde ou secreto na resposta, sem
            credencial na requisição). A Cache API só funciona com domínio próprio ou rota; em{' '}
            <code>*.workers.dev</code> ela não guarda nada.
          </>
        }
      />
      <CodeBlock code={edgeCacheCode} label="catalog.ts" />
      <P
        en={
          <>
            D1 read replicas: with read replication enabled on the database (dashboard, D1, Settings), queries run on a
            nearby replica only through the Sessions API. Keep the bookmark between requests so a user reads at least
            what they wrote; use <code>withSession('first-primary')</code> for writes and for reads that must see the
            latest data.
          </>
        }
        pt={
          <>
            Réplicas de leitura do D1: com a replicação ligada no banco (painel, D1, Settings), as consultas rodam numa
            réplica próxima só pela Sessions API. Guarde o bookmark entre requisições para que o usuário veja pelo menos o
            que escreveu; use <code>withSession('first-primary')</code> para escritas e para leituras que precisam do
            dado mais novo.
          </>
        }
      />
      <CodeBlock code={d1Sessions} label="catalog.ts" />
      <P
        en={
          <>
            Smart Placement: a Worker that makes several round trips to one back end (D1, an external API) runs faster
            near that back end than near the user. Cloudflare moves it after measuring (up to 15 minutes); it only
            affects <code>fetch</code> handlers. With the back end in a known cloud region,{' '}
            <code>placement.region</code> places it directly.
          </>
        }
        pt={
          <>
            Smart Placement: um Worker que faz várias idas e voltas a um back end (D1, uma API externa) roda mais rápido
            perto desse back end do que perto do usuário. A Cloudflare move o Worker depois de medir (até 15 minutos); só
            vale para handlers <code>fetch</code>. Com o back end numa região de nuvem conhecida,{' '}
            <code>placement.region</code> já o posiciona.
          </>
        }
      />
      <CodeBlock code={placement} label="wrangler.jsonc" />
    </>
  );
}

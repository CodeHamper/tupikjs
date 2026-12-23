import { VERSION } from '@site-data/site';
import { CodeBlock } from '../shell/CodeBlock.js';
import { T } from '../shell/T.js';
import { contract, installCommand } from './overview-data.js';

export function InstallSection() {
  return (
    <>
      <h2>
        <T en="Install" pt="Instalar" />
      </h2>
      <CodeBlock code={installCommand} label="terminal" />
      <p lang="en">
        Published on npm as <code>{VERSION}</code> (<code>npm install @tupik/middleware</code> also works). It depends only
        on <code>@tupik/core</code> and imports no <code>node:*</code> module, so the same code runs on Node.js, Bun,
        Deno and Cloudflare Workers.
      </p>
      <p lang="pt-BR">
        Publicado no npm como <code>{VERSION}</code> (<code>npm install @tupik/middleware</code> também funciona). Ele
        depende só de <code>@tupik/core</code> e não importa nenhum módulo <code>node:*</code>, então o mesmo código roda
        em Node.js, Bun, Deno e Cloudflare Workers.
      </p>
    </>
  );
}

export function AttachSection() {
  return (
    <>
      <h2>
        <T en="How middleware attaches" pt="Como o middleware é registrado" />
      </h2>
      <p lang="en">
        Every export is a factory that returns a core <code>MiddlewareHandler</code>. There are two scopes:
        <code>ModuleBuilder.use()</code> and <code>TupikApp.use()</code>.
      </p>
      <p lang="pt-BR">
        Cada export é uma factory que devolve um <code>MiddlewareHandler</code> do core. Há dois escopos:
        <code>ModuleBuilder.use()</code> e <code>TupikApp.use()</code>.
      </p>
      <CodeBlock code={contract} label="contract.ts" />
      <ul class="docs-guide__points" lang="en">
        <li>
          <code>createModule().use(mw)</code> is captured when each route is declared: only routes declared{' '}
          <strong>after</strong> the call get it. Call <code>.use()</code> before <code>.get()</code>/
          <code>.post()</code>.
        </li>
        <li>
          <code>app.use(mw)</code> applies to every route of the app (even already registered ones) and runs before
          module middleware.
        </li>
        <li>
          Request order: <code>onRequest</code> hooks, body limit and JSON parsing, schema validation,{' '}
          <code>preHandler</code>, app middleware, module middleware, the route's <code>access</code> rule and then the
          handler.
        </li>
        <li>
          Unmatched requests also run the app middleware (not the module one), so <code>app.use(cors())</code> can
          answer a preflight before the 404, 405 or automatic <code>OPTIONS</code>.
        </li>
      </ul>
      <ul class="docs-guide__points" lang="pt-BR">
        <li>
          <code>createModule().use(mw)</code> é capturado quando cada rota é declarada: só rotas declaradas{' '}
          <strong>depois</strong> da chamada o recebem. Chame <code>.use()</code> antes de <code>.get()</code>/
          <code>.post()</code>.
        </li>
        <li>
          <code>app.use(mw)</code> vale para todas as rotas do app (inclusive as já registradas) e roda antes dos
          middlewares do módulo.
        </li>
        <li>
          Ordem da requisição: hooks <code>onRequest</code>, limite de body e JSON, validação de schema,{' '}
          <code>preHandler</code>, middlewares do app, middlewares do módulo, a regra <code>access</code> da rota e
          então o handler.
        </li>
        <li>
          Requisições sem rota também passam pelos middlewares do app (não pelos do módulo), então{' '}
          <code>app.use(cors())</code> responde um preflight antes do 404, do 405 ou do <code>OPTIONS</code> automático.
        </li>
      </ul>
    </>
  );
}

export function PipelineSection() {
  return (
    <>
      <h2>
        <T en="Pipeline order" pt="Ordem do pipeline" />
      </h2>
      <p lang="en">
        The full request path is <code>onRequest</code> → <code>body</code> → <code>schema</code> →{' '}
        <code>preHandler</code> → <code>middleware</code> → <code>access</code> → <code>handler</code> →{' '}
        <code>onSend</code>. Middleware wraps only the matched route, so an engine-generated 404, 413 or validation
        error never reaches it. The route's <code>access</code> rule runs after the middleware, so CORS and logging also
        see its 401/403.
      </p>
      <p lang="pt-BR">
        O caminho completo da requisição é <code>onRequest</code> → <code>body</code> → <code>schema</code> →{' '}
        <code>preHandler</code> → <code>middleware</code> → <code>access</code> → <code>handler</code> →{' '}
        <code>onSend</code>. O middleware envolve só a rota casada, então um 404, um 413 ou um erro de validação gerado pelo engine nunca chega até ele. A regra{' '}
        <code>access</code> da rota roda depois do middleware, então CORS e log também veem o 401/403.
      </p>
    </>
  );
}

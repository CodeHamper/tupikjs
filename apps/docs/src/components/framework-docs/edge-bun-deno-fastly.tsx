import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { P } from './prose.js';
import { deno, denoSmoke, fastly, fastlySmoke } from './edge-bun-code.js';

export function DenoFastlySections() {
  return (
    <>
      <h2>Deno</h2>
      <P
        en={
          <>
            <code>toEdgeHandler(app)</code> is a plain{' '}
            <code>(request, env?, ctx?) =&gt; Promise&lt;Response&gt;</code>, so it goes straight into{' '}
            <code>Deno.serve</code>. Verified on Deno 2.9.6. <code>Deno.serve</code> passes its{' '}
            <code>ServeHandlerInfo</code> (<code>remoteAddr</code>, <code>completed</code>) as the second argument, so on
            Deno <code>ctx.runtime.env</code> is that object, not Worker bindings: read configuration with{' '}
            <code>Deno.env</code> instead of <code>getEnv</code>.
          </>
        }
        pt={
          <>
            <code>toEdgeHandler(app)</code> é um <code>(request, env?, ctx?) =&gt; Promise&lt;Response&gt;</code> simples,
            então entra direto no <code>Deno.serve</code>. Verificado no Deno 2.9.6. O <code>Deno.serve</code> passa o
            seu <code>ServeHandlerInfo</code> (<code>remoteAddr</code>, <code>completed</code>) como segundo argumento,
            então no Deno o <code>ctx.runtime.env</code> é esse objeto, não bindings de Worker: leia a configuração com{' '}
            <code>Deno.env</code> em vez de <code>getEnv</code>.
          </>
        }
      />
      <CodeBlock code={deno} label="deno.ts" />
      <P
        en={
          <>
            The smoke test serves a real app on Deno (public and authenticated routes, 401, 404, 405, a validated JSON
            body and malformed JSON) through the official <code>deno</code> npm package, so no shell script downloads
            anything:
          </>
        }
        pt={
          <>
            O smoke test sobe um app real no Deno (rotas públicas e autenticadas, 401, 404, 405, um corpo JSON validado
            e JSON malformado) pelo pacote npm oficial <code>deno</code>, então nenhum script de shell baixa nada:
          </>
        }
      />
      <CodeBlock code={denoSmoke} label="terminal" />

      <h2>Fastly Compute</h2>
      <P
        en={
          <>
            Fastly's JavaScript runtime only dispatches the <code>fetch</code> event, so wire{' '}
            <code>toEdgeHandler(app)</code> with <code>addEventListener</code>:{' '}
            <code>{'export default { fetch }'}</code> compiles, but every request fails with a 500. Fastly passes no
            Worker bindings, so <code>ctx.runtime.env</code> is <code>undefined</code> and <code>getEnv</code> throws:
            read configuration with <code>env()</code> from <code>fastly:env</code>, a Config Store or a Secret Store.
            Pass the <code>FetchEvent</code> as the third argument and it becomes{' '}
            <code>ctx.runtime.executionCtx</code>, with <code>waitUntil</code>.
          </>
        }
        pt={
          <>
            O runtime JavaScript do Fastly só dispara o evento <code>fetch</code>, então ligue o{' '}
            <code>toEdgeHandler(app)</code> com <code>addEventListener</code>:{' '}
            <code>{'export default { fetch }'}</code> compila, mas toda requisição falha com 500. O Fastly não passa
            bindings de Worker, então o <code>ctx.runtime.env</code> é <code>undefined</code> e o <code>getEnv</code>{' '}
            lança um erro: leia a configuração com <code>env()</code> de <code>fastly:env</code>, um Config Store ou um
            Secret Store. Passe o <code>FetchEvent</code> como terceiro argumento e ele vira o{' '}
            <code>ctx.runtime.executionCtx</code>, com <code>waitUntil</code>.
          </>
        }
      />
      <CodeBlock code={fastly} label="fastly.js" />
      <P
        en={
          <>
            Verified on Viceroy 0.23.0, Fastly's local Compute runtime, by the same smoke test as Deno. It compiles the
            app to Wasm with the official <code>@fastly/js-compute</code> 4.3.0 and serves it with{' '}
            <code>@fastly/cli</code> 17.2.0 (<code>fastly compute serve</code>), both run by <code>npx</code> at exact
            versions, locally: no Fastly account, login or deploy.
          </>
        }
        pt={
          <>
            Verificado no Viceroy 0.23.0, o runtime Compute local do Fastly, pelo mesmo smoke test do Deno. Ele compila
            o app para Wasm com o pacote oficial <code>@fastly/js-compute</code> 4.3.0 e o serve com o{' '}
            <code>@fastly/cli</code> 17.2.0 (<code>fastly compute serve</code>), os dois rodados pelo <code>npx</code>{' '}
            em versão exata, localmente: sem conta, login nem deploy no Fastly.
          </>
        }
      />
      <CodeBlock code={fastlySmoke} label="terminal" />
      <P
        en={<>Other Fetch runtimes can call the same handler, but they are not verified yet.</>}
        pt={<>Outros runtimes Fetch podem chamar o mesmo handler, mas ainda não foram verificados.</>}
      />
    </>
  );
}

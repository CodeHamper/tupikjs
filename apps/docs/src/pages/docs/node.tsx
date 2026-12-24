import { l } from '@site-data/i18n';
import { MEASURED, commitUrl } from '@site-data/tupik-measurements';
import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P, Points } from '../../components/framework-docs/prose.js';
import { defineFrameworkDocPage } from '../../components/framework-docs/page.js';
import { ThroughputTable } from '../../components/framework-docs/node-sections.js';
import { NodeWebSocketSection } from '../../components/framework-docs/node-websocket.js';

const serveCode = `import { createApp, createModule } from '@tupik/core';
import { serve } from '@tupik/node';

const routes = createModule('/api').get('/ping', {
  access: 'public',
  handler: (ctx) => ctx.text('pong'),
});

const server = serve(createApp().register(routes), {
  port: 3000, // «0 picks a free port (default)|0 escolhe uma porta livre (padrão)»
  hostname: '127.0.0.1', // «default|padrão»
  bodyLimit: 1024 * 1024, // «1 MiB (default); above it, 413|1 MiB (padrão); acima disso, 413»
  webSocket: true, // «false turns off upgradeWebSocket (default true)|false desliga o upgradeWebSocket (padrão true)»
  onError: (error) => console.error(error), // «the client only gets a generic 500|o cliente só recebe 500 genérico»
  requestTimeout: 30_000, // «also headersTimeout and keepAliveTimeout|também headersTimeout e keepAliveTimeout»
});`;

const closingCode = `serve(app, {
  port: 3000,
  return503OnClosing: true, // «503 to requests that arrive while it closes (default false)|503 para requisições que chegam enquanto ele fecha (padrão false)»
  connectionTimeout: 60_000, // «no traffic for 60 s: the socket is destroyed (default 0, off)|60 s sem tráfego: o socket é destruído (padrão 0, desligado)»
  maxRequestsPerSocket: 1_000, // «then the client reconnects (default 0, no limit)|depois o cliente reconecta (padrão 0, sem limite)»
});`;

const workersCode = `// «each worker runs this file again; the same call only listens|cada worker roda este arquivo de novo; a mesma chamada só escuta»
serve(app, { port: 3000, workers: 'auto' }); // «or a number|ou um número»`;

const dispatchCode = `import { createServer } from 'node:http';
import { dispatch } from '@tupik/node';

// «Bring your own server (HTTPS, HTTP/2 compat, tests):|Use o seu próprio servidor (HTTPS, HTTP/2 compat, testes):»
createServer((req, res) => void dispatch(app, req, res)).listen(3000);`;


export default defineFrameworkDocPage({
  slug: 'node',
  lead: l(
    'The Node.js driver serves any object with fetch(request) over node:http, on Node.js 22 and 24 (22.12 or newer).',
    'O driver Node.js serve qualquer objeto com fetch(request) sobre node:http, em Node.js 22 e 24 (22.12 ou mais novo).',
  ),
  children: (
    <>
      <h2>serve()</h2>
      <CodeBlock code={serveCode} label="server.ts" />

      <h2>
        <T en="Request path" pt="Caminho da requisição" />
      </h2>
      <Points
        en={
          <>
            <li>
              <code>toWebRequest</code> turns the <code>IncomingMessage</code> into a <code>Request</code>, honoring{' '}
              <code>bodyLimit</code>.
            </li>
            <li>
              <code>sendResponse</code> streams the <code>Response</code> with backpressure through{' '}
              <code>drain</code> (SSE included).
            </li>
            <li>
              If the client disconnects, the request <code>AbortSignal</code> fires and the response stream is
              cancelled.
            </li>
            <li>
              Multiple <code>Set-Cookie</code> headers are sent separately, without corrupting attributes such as{' '}
              <code>Expires</code>.
            </li>
          </>
        }
        pt={
          <>
            <li>
              <code>toWebRequest</code> converte o <code>IncomingMessage</code> em <code>Request</code>, respeitando{' '}
              <code>bodyLimit</code>.
            </li>
            <li>
              <code>sendResponse</code> escreve a <code>Response</code> em streaming, com backpressure via{' '}
              <code>drain</code> (incluindo SSE).
            </li>
            <li>
              Se o cliente desconecta, o <code>AbortSignal</code> da requisição dispara e o stream de resposta é
              cancelado.
            </li>
            <li>
              Vários headers <code>Set-Cookie</code> são enviados separadamente, sem corromper atributos como{' '}
              <code>Expires</code>.
            </li>
          </>
        }
      />
      <CodeBlock code={dispatchCode} label="custom-server.ts" />

      <h2>
        <T en="Several cores" pt="Vários núcleos" />
      </h2>
      <P
        en={
          <>
            <code>workers</code> forks <code>node:cluster</code> workers. On Linux each one binds its own socket with{' '}
            <code>SO_REUSEPORT</code> (<code>reusePort: false</code> turns it off). A crashed worker is replaced, and{' '}
            <code>SIGTERM</code> drains in-flight requests for up to <code>shutdownTimeout</code> (10 s). In-memory
            state (rate limits, caches, sessions) is per worker. Details in{' '}
            <a href="/docs/performance/">performance</a>.
          </>
        }
        pt={
          <>
            <code>workers</code> cria workers do <code>node:cluster</code>. No Linux cada um abre o próprio socket com{' '}
            <code>SO_REUSEPORT</code> (<code>reusePort: false</code> desliga). Um worker que cai é substituído, e o{' '}
            <code>SIGTERM</code> espera as requisições em andamento por até <code>shutdownTimeout</code> (10 s). Estado
            em memória (rate limit, cache, sessão) é por worker. Detalhes em{' '}
            <a href="/docs/performance/">desempenho</a>.
          </>
        }
      />
      <CodeBlock code={workersCode} label="server.ts" />

      <h2>
        <T en="Graceful shutdown" pt="Encerramento gracioso" />
      </h2>
      <P
        en={
          <>
            On <code>SIGTERM</code> or <code>SIGINT</code>, <code>serve</code> stops accepting connections, lets the
            requests in flight finish and closes each keep-alive socket as soon as it is idle. What is still running
            after <code>shutdownTimeout</code> (10 s) is dropped. The app's <code>onShutdown</code> hooks run next, all
            of them even when one fails (<code>onStartup</code> ran before the server listened). The process then ends with the same signal, unless
            your code has its own listener for it, which then decides when to exit. A second signal ends the process
            at once. <code>gracefulShutdown: false</code> turns this off, and the listeners are removed when the
            server closes.
          </>
        }
        pt={
          <>
            Ao receber <code>SIGTERM</code> ou <code>SIGINT</code>, o <code>serve</code> para de aceitar conexões,
            deixa as requisições em andamento terminarem e fecha cada socket keep-alive assim que fica ocioso. O que
            ainda estiver rodando depois de <code>shutdownTimeout</code> (10 s) é derrubado. Depois, rodam todos os
            hooks{' '}
            <code>onShutdown</code> do app, mesmo que um falhe (os <code>onStartup</code> rodaram antes de o
            servidor escutar). Em seguida, o processo termina com o mesmo sinal, a não ser que o seu código tenha um
            listener próprio para ele; nesse caso, o listener decide quando sair. Um segundo sinal encerra o processo na hora. <code>gracefulShutdown: false</code> desliga
            esse comportamento, e os listeners são removidos quando o servidor fecha.
          </>
        }
      />

      <h3>
        <T en="Requests that arrive while it closes" pt="Requisições que chegam enquanto ele fecha" />
      </h3>
      <P
        en={
          <>
            A request can still arrive on a connection that was just opened, or behind a slow one on the same socket. By
            default it runs. With <code>return503OnClosing: true</code> it gets a 503 (code <code>HTTP_ERROR</code>) without
            running the app, so it can be sent to another instance, and the answers of the requests in flight
            carry <code>Connection: close</code>; a request already waiting behind one of them gets no answer, and the client
            sends it again. <code>connectionTimeout</code> also counts while a handler runs or a
            stream is silent, so keep it above both. Between two requests of a keep-alive
            socket, <code>keepAliveTimeout</code> applies instead, unless it is 0; an open WebSocket follows its
            own <code>idleTimeout</code>.
          </>
        }
        pt={
          <>
            Uma requisição ainda pode chegar numa conexão recém-aberta, ou atrás de uma lenta no mesmo socket. Por
            padrão ela roda. Com <code>return503OnClosing: true</code>, ela recebe um 503 (código{' '}
            <code>HTTP_ERROR</code>) sem rodar o app, então pode ser enviada a outra instância, e as respostas das
            requisições em andamento levam <code>Connection: close</code>; uma requisição já na fila atrás de uma delas fica sem
            resposta, e o cliente a envia de novo. O <code>connectionTimeout</code> também conta
            enquanto um handler roda ou um stream fica em silêncio, então deixe-o acima dos dois. Entre duas requisições
            de um socket keep-alive, vale o <code>keepAliveTimeout</code>, a menos que ele seja 0; um WebSocket aberto
            segue o próprio <code>idleTimeout</code>.
          </>
        }
      />
      <CodeBlock code={closingCode} label="server.ts" />

      <NodeWebSocketSection />

      <h2>Fast-path</h2>
      <P
        en={
          <>
            A body-less <code>GET</code>/<code>HEAD</code> request is answered through a lightweight request object
            built directly from <code>IncomingMessage</code>, without allocating a native undici <code>Request</code>.
            Combined with light responses for <code>ctx.json()</code>/<code>text()</code>/<code>html()</code> that carry
            no custom headers, this is the cheapest path through the driver. The gain is structural; the numbers below
            are measured results.
          </>
        }
        pt={
          <>
            Uma requisição <code>GET</code>/<code>HEAD</code> sem corpo é respondida por um objeto de requisição leve,
            montado direto do <code>IncomingMessage</code>, sem alocar um <code>Request</code> nativo do undici. Somado
            às respostas leves para <code>ctx.json()</code>/<code>text()</code>/<code>html()</code> sem headers
            customizados, esse é o caminho mais barato pelo driver. O ganho é estrutural; os números abaixo são
            resultados medidos.
          </>
        }
      />

      <h2>
        <T en="Measured throughput" pt="Throughput medido" />
      </h2>
      <P
        en={
          <>
            Tupik {MEASURED.version} (commit{' '}
            <a href={commitUrl}>
              <code>{MEASURED.commit}</code>
            </a>
            ) on Node {MEASURED.node}, measured on {MEASURED.date} with autocannon on the same machine ({MEASURED.platform},{' '}
            {MEASURED.cpu}). Both routes answer JSON, and the <code>POST</code> validates its body. The 4 workers are{' '}
            <code>{'serve(app, { workers: 4 })'}</code>. Each result is the mean of the rounds.
          </>
        }
        pt={
          <>
            Tupik {MEASURED.version} (commit{' '}
            <a href={commitUrl}>
              <code>{MEASURED.commit}</code>
            </a>
            ) no Node {MEASURED.node}, medido em {MEASURED.date} com autocannon na mesma máquina ({MEASURED.platform},{' '}
            {MEASURED.cpu}). As duas rotas respondem JSON, e o <code>POST</code> valida o corpo. Os 4 workers são{' '}
            <code>{'serve(app, { workers: 4 })'}</code>. Cada resultado é a média das rodadas.
          </>
        }
      />
      <ThroughputTable />

      <aside
        class="callout"
        aria-label="Measurement note"
        data-aria-en="Measurement note"
        data-aria-pt="Nota de medição"
      >
        <p lang="en">
          <strong>Honest limit:</strong> Custom headers, streams or a handler that returns a native{' '}
          <code>Response</code> take the standard path (correct, without the fast-path gain).
        </p>
        <p lang="pt-BR">
          <strong>Limite honesto:</strong> headers customizados, streams ou um handler que devolve um{' '}
          <code>Response</code> nativo seguem o caminho padrão (correto, sem o ganho do fast-path).
        </p>
      </aside>
    </>
  ),
});

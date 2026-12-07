import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P, Points } from './prose.js';
import { HandlersList, WebSocketOptionsTable } from './node-sections.js';

const webSocketCode = `import { createApp, createModule } from '@tupik/core';
import { serve, upgradeWebSocket } from '@tupik/node';

// «anonymous clients get 401 before the handshake|cliente anônimo recebe 401 antes do handshake»
const live = createModule('', { access: 'authenticated' }).get('/ws', {
  handler: (ctx) =>
    upgradeWebSocket(
      ctx,
      {
        open: (ws) => ws.send('hello ' + ctx.principal.id),
        message: (ws, data) => ws.send(typeof data === 'string' ? data.toUpperCase() : data),
        close: (ws, code, reason) => console.log('closed', code, reason),
      },
      { maxPayload: 64 * 1024, origin: ['https://app.example.com'] },
    ),
});

serve(createApp({ authenticate: findUser }).register(live), { port: 3000 });`;

const upgradeCode = `import { createServer } from 'node:http';
import { dispatch, dispatchUpgrade } from '@tupik/node';

const server = createServer((req, res) => void dispatch(app, req, res));
// «the upgrade runs the same pipeline (hooks, middleware, access)|o upgrade passa pelo mesmo pipeline (hooks, middleware, access)»
server.on('upgrade', (req, socket, head) => void dispatchUpgrade(app, req, socket, head));
server.listen(3000);`;

export function NodeWebSocketSection() {
  return (
    <>
      <h2>WebSocket</h2>
      <P
        en={
          <>
            The upgrade request goes through the app like any request: hooks, middleware, <code>access</code> and
            validation run before the 101. The route handler accepts it with{' '}
            <code>upgradeWebSocket(ctx, handlers, options)</code>, so an anonymous client gets its 401 before the
            handshake. The frame layer (RFC 6455) is native, with no dependency.
          </>
        }
        pt={
          <>
            A requisição de upgrade passa pelo app como qualquer requisição: hooks, middleware, <code>access</code> e
            validação rodam antes do 101. O handler da rota aceita com{' '}
            <code>upgradeWebSocket(ctx, handlers, options)</code>, então um cliente anônimo recebe 401 antes do
            handshake. A camada de quadros (RFC 6455) é nativa, sem dependência.
          </>
        }
      />
      <CodeBlock code={webSocketCode} label="server.ts" />

      <h3>
        <T en="Handlers" pt="Handlers" />
      </h3>
      <HandlersList />

      <h3>
        <T en="Options" pt="Opções" />
      </h3>
      <WebSocketOptionsTable />

      <h3>
        <T en="Limits and your own server" pt="Limites e servidor próprio" />
      </h3>
      <Points
        en={
          <>
            <li>
              Text, binary, fragmented messages, ping/pong and the closing handshake. Invalid UTF-8 closes with 1007,
              protocol errors with 1002.
            </li>
            <li>
              No <code>permessage-deflate</code>: frames are never compressed.
            </li>
            <li>
              A plain HTTP request to the route, or the same route on any runtime other than <code>@tupik/node</code>,
              gets 426 Upgrade Required.
            </li>
            <li>
              <code>server.close()</code> sends 1001 to open sockets.{' '}
              <code>{'serve(app, { webSocket: false })'}</code> turns the feature off, and the driver also steps aside
              when you attach your own <code>'upgrade'</code> listener.
            </li>
            <li>
              With your own <code>node:http</code> server, call <code>dispatchUpgrade(app, req, socket, head)</code> from
              its <code>'upgrade'</code> event.
            </li>
          </>
        }
        pt={
          <>
            <li>
              Texto, binário, mensagens fragmentadas, ping/pong e o handshake de fechamento. UTF-8 inválido fecha com
              1007, erro de protocolo com 1002.
            </li>
            <li>
              Sem <code>permessage-deflate</code>: os quadros nunca são comprimidos.
            </li>
            <li>
              Uma requisição HTTP comum para a rota, ou a mesma rota em qualquer runtime que não o{' '}
              <code>@tupik/node</code>, recebe 426 Upgrade Required.
            </li>
            <li>
              <code>server.close()</code> manda 1001 aos sockets abertos.{' '}
              <code>{'serve(app, { webSocket: false })'}</code> desliga o recurso, e o driver também sai do caminho
              quando você liga o seu próprio listener de <code>'upgrade'</code>.
            </li>
            <li>
              Com o seu próprio servidor <code>node:http</code>, chame{' '}
              <code>dispatchUpgrade(app, req, socket, head)</code> no evento <code>'upgrade'</code> dele.
            </li>
          </>
        }
      />
      <CodeBlock code={upgradeCode} label="custom-server.ts" />
      <P
        en={
          <>
            The{' '}
            <a href="/docs/examples/">
              <code>realtime</code> example
            </a>{' '}
            uses this upgrade next to SSE, and{' '}
            <a href="/docs/client/">
              <code>createWebSocket</code>
            </a>{' '}
            reconnects on the client side.
          </>
        }
        pt={
          <>
            O{' '}
            <a href="/docs/examples/">
              exemplo <code>realtime</code>
            </a>{' '}
            usa esse upgrade ao lado do SSE, e o{' '}
            <a href="/docs/client/">
              <code>createWebSocket</code>
            </a>{' '}
            reconecta do lado do cliente.
          </>
        }
      />
    </>
  );
}

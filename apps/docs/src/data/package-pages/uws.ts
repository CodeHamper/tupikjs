import { l } from '../i18n';
import type { PackageLanding } from './types';
import { DRIVERS, MEASURED, driversMethod, measuredOn, thousands } from '../tupik-measurements';

const { node, uws: uwsResult } = DRIVERS;
const uwsGet = thousands(uwsResult.get.reqPerSec);
const nodeGet = thousands(node.get.reqPerSec);
const uwsPost = thousands(uwsResult.post.reqPerSec);
const nodePost = thousands(node.post.reqPerSec);
const condition = l(`pnpm bench:drivers · ${driversMethod.en} · ${measuredOn}`, `pnpm bench:drivers · ${driversMethod.pt} · ${measuredOn}`);

const usage = `import uWS from 'uWebSockets.js';
import { createApp, createModule } from '@tupik/core';
import { upgradeWebSocket } from '@tupik/node';
import { serveUws } from '@tupik/uws';

const chat = createModule('', { access: 'authenticated' }).get('/ws', {
  handler: (ctx) =>
    upgradeWebSocket(ctx, {
      message: (ws, data) => ws.send(typeof data === 'string' ? 'echo: ' + data : data),
    }, { origin: ['https://app.example'] }),
});

// verify: your own token check, returns the principal or null
const app = createApp({ authenticate: (ctx) => verify(ctx.req.headers.get('authorization')) }).register(chat);

// an existing uWS App: native routes live next to the Tupik app
const native = uWS.App().get('/ping', (res) => res.end('pong'));

const server = serveUws(app, { port: 3000, app: native });
console.log('listening on', server.port);
// later: server.close();`;

export const uws: PackageLanding = {
  slug: 'uws',
  name: '@tupik/uws',
  icon: 'trending-up',
  tagline: l('Serve a Tupik app on uWebSockets.js instead of node:http.', 'Sirva um app Tupik no uWebSockets.js em vez do node:http.'),
  title: l('Same app, ', 'O mesmo app, '),
  accent: l('more requests per second.', 'mais requisições por segundo.'),
  lead: l(
    'Swap `serve` for `serveUws` and the app runs on the uWebSockets.js HTTP server. Routing, hooks, `access`, validation and WebSocket behave as on `@tupik/node`.',
    'Troque o `serve` pelo `serveUws` e o app roda no servidor HTTP do uWebSockets.js. Roteamento, hooks, `access`, validação e WebSocket se comportam como no `@tupik/node`.',
  ),
  description: l(
    'uWebSockets.js adapter for Tupik: the @tupik/node request handling and upgradeWebSocket on the uWS server, with streaming bodies, a 1 MiB body limit and measured numbers.',
    'Adaptador uWebSockets.js do Tupik: o tratamento de requisição e o upgradeWebSocket do @tupik/node no servidor do uWS, com corpo em stream, limite de 1 MiB e números medidos.',
  ),
  install: 'npm i @tupik/uws',
  docs: { label: l('Read the API reference', 'Ler a referência da API'), href: '/docs/api/#uws' },
  facts: [
    { value: uwsGet, label: l(`req/s on GET /json (${nodeGet.en} on @tupik/node)`, `req/s em GET /json (${nodeGet.pt} no @tupik/node)`), condition },
    { value: uwsPost, label: l(`req/s on POST /echo (${nodePost.en} on @tupik/node)`, `req/s em POST /echo (${nodePost.pt} no @tupik/node)`), condition },
    { value: l('20.72.0', '20.72.0'), label: l('uWebSockets.js version verified', 'versão do uWebSockets.js verificada') },
    { value: l('1 MiB', '1 MiB'), label: l('default body limit, 413 above it', 'limite de corpo padrão, 413 acima') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What the adapter does', 'O que o adaptador faz'),
      title: l('A faster server, the same contract', 'Um servidor mais rápido, o mesmo contrato'),
      lead: l(
        `Tupik ${MEASURED.version} (commit ${MEASURED.commit}), measured on ${MEASURED.date} on Node ${MEASURED.node}: ${driversMethod.en}, on the same machine (${MEASURED.platform}, ${MEASURED.cpu}).`,
        `Tupik ${MEASURED.version} (commit ${MEASURED.commit}), medido em ${MEASURED.date} no Node ${MEASURED.node}: ${driversMethod.pt}, na mesma máquina (${MEASURED.platform}, ${MEASURED.cpu}).`,
      ),
    },
    items: [
      {
        id: 'parity',
        icon: 'check-circle',
        wide: true,
        title: l('Same behavior as @tupik/node', 'Mesmo comportamento do @tupik/node'),
        text: l(
          'The same lightweight request: no native `Request`, headers copied only when read, the abort signal created only when read. 404, 405 and the 400 for an unsafe Host match, and a parity test suite checks it.',
          'A requisição leve é a mesma: sem `Request` nativo, headers copiados só quando lidos e sinal de abort criado só quando lido. As respostas 404, 405 e 400 para Host inseguro são iguais, e uma suíte de testes de paridade confirma isso.',
        ),
      },
      {
        id: 'body',
        icon: 'download',
        title: l('Bodies with backpressure', 'Corpo com backpressure'),
        text: l('The socket pauses while the app is not reading, and the body stops at `bodyLimit` with a 413.', 'O socket pausa enquanto o app não lê, e a leitura para ao atingir o `bodyLimit`, com um 413.'),
      },
      {
        id: 'response',
        icon: 'upload',
        title: l('Responses in one write', 'Resposta numa escrita só'),
        text: l(
          'A known body leaves in one write with an exact `content-length`. Streams wait for `onWritable` when uWS is full and stop when the client leaves.',
          'Um corpo conhecido sai numa escrita com `content-length` exato. Streams aguardam o `onWritable` quando o uWS fica cheio e param quando o cliente se desconecta.',
        ),
      },
      {
        id: 'websocket',
        icon: 'message-square',
        title: l('upgradeWebSocket, unchanged', 'upgradeWebSocket, sem mudança'),
        text: l(
          'The route from `@tupik/node` works on `ws(\'/*\')`. The whole pipeline runs before the 101, so an anonymous client gets its 401.',
          'A rota do `@tupik/node` funciona em `ws(\'/*\')`. O pipeline inteiro roda antes do 101, então um cliente anônimo recebe o 401.',
        ),
      },
      {
        id: 'native',
        icon: 'layers',
        title: l('Native uWS routes alongside', 'Rotas nativas do uWS ao lado'),
        text: l('Pass your own `App()` or `SSLApp()` as `app` and keep uWS routes next to the Tupik app.', 'Passe o seu `App()` ou `SSLApp()` em `app` e mantenha rotas do uWS ao lado do app Tupik.'),
      },
      {
        id: 'close',
        icon: 'power',
        title: l('A clean shutdown', 'Um encerramento limpo'),
        text: l(
          '`close()` stops listening, sends 1001 to WebSockets and ends in-flight responses with `Connection: close`.',
          '`close()` para de escutar, envia 1001 aos WebSockets e encerra as respostas em andamento com `Connection: close`.',
        ),
      },
      {
        id: 'cores',
        icon: 'cpu',
        wide: true,
        title: l('One process per core', 'Um processo por núcleo'),
        text: l(
          'uWS runs on one thread. On Linux it listens with `SO_REUSEPORT`, so start one process per core, for example with `node:cluster`, and call `serveUws` with the same port in each.',
          'O uWS roda numa thread. No Linux ele escuta com `SO_REUSEPORT`, então suba um processo por núcleo, por exemplo com `node:cluster`, e chame `serveUws` com a mesma porta em cada um.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Tupik and native uWS on one port', 'Tupik e uWS nativo na mesma porta'),
      lead: l('uWebSockets.js is not on the npm registry: install it from its GitHub tag as a peer dependency.', 'O uWebSockets.js não está no registro do npm: instale pela tag do GitHub, como peer dependency.'),
    },
    points: [
      l('`npm i uNetworking/uWebSockets.js#v20.72.0` next to the adapter.', '`npm i uNetworking/uWebSockets.js#v20.72.0` junto do adaptador.'),
      l('`webSocket: { maxPayloadLength }` sets the uWS ceiling (16 MiB by default).', '`webSocket: { maxPayloadLength }` define o teto do uWS (16 MiB por padrão).'),
      l('`createUwsHandler(app)` mounts the app on uWS routes you register yourself.', '`createUwsHandler(app)` monta o app em rotas do uWS que você mesmo registra.'),
    ],
    code: usage,
    label: 'server.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('When to pick it over @tupik/node', 'Quando escolher em vez do @tupik/node'),
    },
    columns: ['@tupik/uws', '@tupik/node'],
    rows: [
      { feature: l('Routing, access and validation', 'Roteamento, access e validação'), cells: [true, true] },
      { feature: l(`GET /json, req/s (${MEASURED.version})`, `GET /json, req/s (${MEASURED.version})`), cells: [uwsGet, nodeGet] },
      { feature: l(`POST /echo, req/s (${MEASURED.version})`, `POST /echo, req/s (${MEASURED.version})`), cells: [uwsPost, nodePost] },
      { feature: l('upgradeWebSocket', 'upgradeWebSocket'), cells: [true, true] },
      { feature: l('closeTimeout for the close handshake', 'closeTimeout no fechamento'), cells: [false, true] },
      { feature: l('Built-in cluster workers', 'Workers de cluster embutidos'), cells: [l('one process per core', 'um processo por núcleo'), true] },
      { feature: l('Installs from the npm registry', 'Instala pelo registro do npm'), cells: [l('GitHub tag', 'tag do GitHub'), true] },
    ],
  },
  cta: {
    title: l('Change one import, measure again', 'Troque um import e meça de novo'),
    lead: l('Install it with uWebSockets.js, call `serveUws(app)` and run your own load test.', 'Instale com o uWebSockets.js, chame `serveUws(app)` e rode o seu próprio teste de carga.'),
  },
};

import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { createApp, createModule } from '@tupik/core';
import { serve, upgradeWebSocket } from '@tupik/node';

const live = createModule('', { access: 'authenticated' }).get('/ws', {
  // runs after hooks, middleware and access: anonymous clients get 401
  handler: (ctx) =>
    upgradeWebSocket(
      ctx,
      { message: (ws, data) => ws.send(data) },
      { origin: ['https://app.example.com'], maxPayload: 64 * 1024 },
    ),
});

// findUser: your own token check
const app = createApp({ authenticate: findUser }).register(live);

// one worker per core; SO_REUSEPORT on Linux with Node 22.12+
serve(app, { port: 3000, workers: 'auto', bodyLimit: 512 * 1024 });`;

export const node: PackageLanding = {
  slug: 'node',
  name: '@tupik/node',
  icon: 'server',
  tagline: l('The node:http driver: streaming, body limit, cluster and native WebSocket.', 'O driver node:http: streaming, limite de corpo, cluster e WebSocket nativo.'),
  title: l('Node.js serving, ', 'Servindo com Node.js, '),
  accent: l('without the glue.', 'sem código de cola.'),
  lead: l(
    'Serve any app with `fetch(request)` over `node:http`. Bodies stream with a limit, requests without a body skip the native `Request`, and WebSocket upgrades go through your routes.',
    'Sirva qualquer app com `fetch(request)` sobre o `node:http`. O corpo chega em stream, com limite, requisições sem corpo não criam o `Request` nativo, e o upgrade de WebSocket passa pelas suas rotas.',
  ),
  description: l(
    'Node.js HTTP driver for Tupik: node:http with streaming and a 1 MiB body limit, a fast path for body-less requests, cluster workers and RFC 6455 WebSocket with no extra dependency.',
    'Driver HTTP do Tupik para Node.js: node:http com streaming e limite de corpo de 1 MiB, atalho para requisição sem corpo, workers de cluster e WebSocket RFC 6455 sem dependência extra.',
  ),
  install: 'npm i @tupik/node',
  docs: { label: l('Read the Node.js guide', 'Ler o guia do Node.js'), href: '/docs/node/' },
  facts: [
    { value: l('22.12+', '22.12+'), label: l('Node.js, verified on 22 and 24', 'Node.js, verificado no 22 e no 24') },
    { value: l('1 MiB', '1 MiB'), label: l('default body limit, 413 above it', 'limite de corpo padrão, 413 acima') },
    { value: l('0', '0'), label: l('extra dependencies for WebSocket', 'dependências extras para WebSocket') },
    { value: l("'auto'", "'auto'"), label: l('workers: one process per core', 'workers: um processo por núcleo') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What the driver does', 'O que o driver faz'),
      title: l('The parts you would write by hand', 'As partes que você escreveria à mão'),
      lead: l('Body limits, upgrades, workers and shutdown live in one function call.', 'Limite de corpo, upgrade, workers e encerramento cabem numa chamada de função.'),
    },
    items: [
      {
        id: 'fast-path',
        icon: 'zap',
        wide: true,
        title: l('A fast path for GET, HEAD and OPTIONS', 'Um atalho para GET, HEAD e OPTIONS'),
        text: l(
          'Requests without a body never build a native `Request`. Headers are copied only when read, the abort signal is created only when read, and `ctx.json` answers are written without a native `Response`.',
          'Requisição sem corpo nunca monta um `Request` nativo. Os headers só são copiados quando lidos, o sinal de abort só é criado quando alguém o lê, e as respostas de `ctx.json` são escritas sem um `Response` nativo.',
        ),
      },
      {
        id: 'body',
        icon: 'shield',
        title: l('Streaming with a ceiling', 'Stream com teto'),
        text: l('Bodies stream into the app with backpressure and stop at `bodyLimit` (1 MiB by default) with a 413.', 'O corpo entra no app em stream com backpressure, e a leitura para ao atingir o `bodyLimit` (1 MiB por padrão), com um 413.'),
      },
      {
        id: 'websocket',
        icon: 'message-square',
        title: l('WebSocket through your routes', 'WebSocket pelas suas rotas'),
        text: l(
          'The upgrade runs hooks, middleware and `access` first. `origin`, `protocols`, `maxPayload` (1009) and `idleTimeout` (1001) are options.',
          'O upgrade passa antes por hooks, middleware e `access`. `origin`, `protocols`, `maxPayload` (1009) e `idleTimeout` (1001) são opções.',
        ),
      },
      {
        id: 'cluster',
        icon: 'cpu',
        title: l('Cluster workers built in', 'Workers de cluster embutidos'),
        text: l(
          '`workers: n` or `\'auto\'` forks `node:cluster`. A crashed worker comes back after 100 ms, doubling up to 5 s.',
          '`workers: n` ou `\'auto\'` abre processos com `node:cluster`. Um worker que cai volta depois de 100 ms, e a espera dobra até 5 s.',
        ),
      },
      {
        id: 'timeouts',
        icon: 'clock',
        title: l('Timeouts you can set', 'Timeouts ajustáveis'),
        text: l('`headersTimeout`, `requestTimeout`, `keepAliveTimeout`, `connectionTimeout` and `maxRequestsPerSocket` map straight to the `node:http` server.', '`headersTimeout`, `requestTimeout`, `keepAliveTimeout`, `connectionTimeout` e `maxRequestsPerSocket` vão direto para o servidor `node:http`.'),
      },
      {
        id: 'own-server',
        icon: 'wrench',
        title: l('Bring your own server', 'Use o seu próprio servidor'),
        text: l(
          '`dispatch(app, req, res)` handles one request and `dispatchUpgrade` one `\'upgrade\'` event inside a server you already run.',
          '`dispatch(app, req, res)` trata uma requisição e o `dispatchUpgrade` um evento `\'upgrade\'` dentro de um servidor que você já roda.',
        ),
      },
      {
        id: 'errors',
        icon: 'lock',
        wide: true,
        title: l('Safe defaults', 'Padrões seguros'),
        text: l(
          'It binds to `127.0.0.1` unless you say otherwise. Unexpected failures reach `onError` and the client only sees a generic 500. A Host or target that could change the routed path gets a 400.',
          'Escuta em `127.0.0.1`, a menos que você configure outro endereço. Falhas inesperadas chegam ao `onError` e o cliente só vê um 500 genérico. Um Host ou um alvo da requisição que mudasse o caminho roteado recebe 400.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('A WebSocket behind a login, on every core', 'Um WebSocket com login, em todos os núcleos'),
      lead: l('The upgrade is a route like any other, so the access rule you already wrote protects it.', 'O upgrade é uma rota como as outras, então a regra de acesso que você já escreveu o protege.'),
    },
    points: [
      l('A plain HTTP request to the route gets 426 Upgrade Required.', 'Uma requisição HTTP comum na rota recebe 426 Upgrade Required.'),
      l('`server.close()` sends 1001 to open sockets before it stops.', '`server.close()` envia 1001 aos sockets abertos antes de parar.'),
      l('Attach your own `\'upgrade\'` listener and the driver steps aside.', 'Se você registrar um listener `\'upgrade\'` próprio, o driver deixa o caminho livre.'),
    ],
    code: usage,
    label: 'server.ts',
  },
  cta: {
    title: l('Run it on the Node.js you have', 'Rode no Node.js que você já tem'),
    lead: l('Install it, call `serve(app)` and read the guide for workers and WebSocket.', 'Instale, chame `serve(app)` e leia o guia para workers e WebSocket.'),
  },
};

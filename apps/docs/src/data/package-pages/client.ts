import { l } from '../i18n';
import type { PackageLanding } from './types';
import { SIZES, kilobytes, measuredOn } from '../tupik-measurements';

const usage = `import { createApp, createModule } from '@tupik/core';
import { createTypedClient, streamSse } from '@tupik/client';

const app = createApp().register(
  createModule('/users').get('/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params.id, name: 'Ada' }) }),
);

// paths, params and data come from typeof app: no code generation
const client = createTypedClient<typeof app>({ baseUrl: 'https://api.example.com' });

const result = await client.get('/users/:id', { params: { id: '7' } });
if (result.ok) console.log(result.data.name); // typed as string
else if (result.kind === 'problem') console.log(result.error.code); // RFC 9457 problem
else console.log(result.kind); // 'http', 'network', 'timeout' or 'abort'

// Server-Sent Events from any text/event-stream body
const res = await fetch('https://api.example.com/events');
if (res.body) for await (const event of streamSse(res.body)) console.log(event.event, event.data);`;

export const client: PackageLanding = {
  slug: 'client',
  name: '@tupik/client',
  icon: 'send',
  tagline: l('A typed RPC client inferred from typeof app, with SSE and WebSocket helpers.', 'Cliente RPC tipado a partir do typeof app, com helpers de SSE e WebSocket.'),
  title: l('Call your API with ', 'Chame a sua API com '),
  accent: l('the types it already has.', 'os tipos que ela já tem.'),
  lead: l(
    'createTypedClient<typeof app>() reads paths, params, inputs and response data straight from your routes. No code generation, no schema file to keep in sync, and every failure comes back as a value.',
    'O createTypedClient<typeof app>() lê caminhos, params, entradas e dados de resposta direto das suas rotas. Sem geração de código, sem arquivo de schema para manter em dia, e toda falha volta como valor.',
  ),
  description: l(
    'Type-safe RPC client for Tupik apps: types inferred from typeof app, RFC 9457 errors as values, SSE parser with reconnect and a WebSocket helper.',
    'Cliente RPC tipado para apps Tupik: tipos inferidos do typeof app, erros RFC 9457 como valor, leitor de SSE com reconexão e helper de WebSocket.',
  ),
  install: 'npm i @tupik/client',
  docs: { label: l('Read the client docs', 'Ler a documentação'), href: '/docs/client/' },
  facts: [
    { value: l('0', '0'), label: l('lines of generated code', 'linhas de código gerado') },
    { value: l('5', '5'), label: l('failure kinds, all typed values', 'tipos de falha, todos como valor tipado') },
    { value: l('0', '0'), label: l('runtime imports: core is types only', 'imports em runtime: o núcleo entra só como tipo') },
    {
      value: kilobytes(SIZES.clientGzip),
      label: l('the whole build, gzipped', 'o build inteiro, com gzip'),
      condition: l(`dist/index.mjs · gzip · ${measuredOn}`, `dist/index.mjs · gzip · ${measuredOn}`),
    },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this client', 'Por que este cliente'),
      title: l('The server is the contract', 'O servidor é o contrato'),
      lead: l('Change a route and the compiler shows every call that broke.', 'Mude uma rota e o compilador mostra cada chamada que quebrou.'),
    },
    items: [
      {
        id: 'inferred',
        icon: 'code',
        wide: true,
        title: l('Types from typeof app', 'Tipos do typeof app'),
        text: l(
          'Paths, `:name` params, body, query and response `data` are inferred from the routes you registered. There is no build step and no file to regenerate. A param left without a value throws before the request, naming the param and the route.',
          'Caminhos, params `:name`, body, query e `data` da resposta são inferidos das rotas que você registrou. Não há etapa de build nem arquivo para gerar de novo. Um param sem valor lança erro antes da requisição, com o nome do param e da rota.',
        ),
      },
      {
        id: 'result',
        icon: 'check-circle',
        title: l('Errors are values', 'Erros são valores'),
        text: l('Every call resolves to `{ ok: true, data }` or `{ ok: false, kind, error }`. No try and catch around each request.', 'Toda chamada resolve em `{ ok: true, data }` ou `{ ok: false, kind, error }`. Nada de try e catch em volta de cada requisição.'),
      },
      {
        id: 'codes',
        icon: 'alert-triangle',
        title: l('Error codes are typed too', 'Códigos de erro também são tipados'),
        text: l('On a `problem`, `error.code` is the route\'s declared `errors` plus `UNAUTHORIZED`, `FORBIDDEN` and `NOT_FOUND`.', 'Num `problem`, o `error.code` são os `errors` declarados na rota mais `UNAUTHORIZED`, `FORBIDDEN` e `NOT_FOUND`.'),
      },
      {
        id: 'sse',
        icon: 'activity',
        title: l('SSE that follows the spec', 'SSE que segue a especificação'),
        text: l('`streamSse` keeps `id` and `retry` like the WHATWG spec and accepts CRLF, LF and lone CR line endings.', 'O `streamSse` mantém `id` e `retry` como a especificação WHATWG e aceita fim de linha CRLF, LF e CR sozinho.'),
      },
      {
        id: 'reconnect',
        icon: 'repeat',
        title: l('Reconnect with Last-Event-ID', 'Reconexão com Last-Event-ID'),
        text: l('`connectSse` reconnects over `fetch`, sends the last event id and honors the server `retry:` delay.', 'O `connectSse` reconecta pelo `fetch`, envia o id do último evento e respeita o atraso `retry:` do servidor.'),
      },
      {
        id: 'ws',
        icon: 'message-square',
        title: l('WebSocket helper', 'Helper de WebSocket'),
        text: l('`createWebSocket` takes an injectable constructor and an optional reconnect, so it runs in tests and in any runtime. The reconnect delay doubles after each attempt, and the count starts over only after a connection has stayed open for 5 s.', 'O `createWebSocket` aceita um construtor injetável e reconexão opcional, então roda em testes e em qualquer runtime. O atraso da reconexão dobra a cada tentativa, e a contagem recomeça só depois que uma conexão ficou aberta por 5 s.'),
      },
      {
        id: 'in-process',
        icon: 'terminal',
        wide: true,
        title: l('Test without a server', 'Teste sem servidor'),
        text: l(
          'Pass `fetch: (input, init) => app.fetch(new Request(input, init))` and the same typed client calls the app in process.',
          'Passe `fetch: (input, init) => app.fetch(new Request(input, init))` e o mesmo cliente tipado chama a app no mesmo processo.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('One import, typed calls', 'Um import, chamadas tipadas'),
      lead: l('The client only needs the type of the app, never its code.', 'O cliente só precisa do tipo da app, nunca do código dela.'),
    },
    points: [
      l('`get`, `post`, `put`, `patch`, `delete`, `head` and `options`, each checked against the route.', '`get`, `post`, `put`, `patch`, `delete`, `head` e `options`, cada um conferido com a rota.'),
      l('A `GET` or `HEAD` call takes no `body`, in the types and at runtime.', 'Chamada `GET` ou `HEAD` não aceita `body`, nos tipos e em runtime.'),
      l('`createClient` gives the same requests without types, for scripts and tools.', 'O `createClient` faz as mesmas requisições sem tipos, para scripts e ferramentas.'),
    ],
    code: usage,
    label: 'client.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('Where the usual options cost you', 'Onde as opções comuns cobram'),
    },
    columns: ['@tupik/client', 'Hand-written fetch', 'Generated client'],
    rows: [
      { feature: l('Types follow the server', 'Tipos acompanham o servidor'), cells: [true, false, l('after regenerating', 'depois de gerar de novo')] },
      { feature: l('No build step', 'Sem etapa de build'), cells: [true, true, false] },
      { feature: l('Failures as typed values', 'Falhas como valor tipado'), cells: [true, false, l('varies', 'depende')] },
      { feature: l('SSE parser included', 'Leitor de SSE incluso'), cells: [true, false, l('rarely', 'raramente')] },
    ],
  },
  cta: {
    title: l('Share types, not schemas', 'Compartilhe tipos, não schemas'),
    lead: l('Install it in the front end and import the type of your app.', 'Instale no front-end e importe o tipo da sua app.'),
  },
};

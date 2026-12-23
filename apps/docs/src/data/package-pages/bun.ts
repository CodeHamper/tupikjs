import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { createApp, createModule } from '@tupik/core';
import { serveBun } from '@tupik/bun';

const app = createApp().register(
  createModule()
    .get('/users/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params.id }) })
    .get('/files/*rest', { access: 'public', handler: (ctx) => ({ path: ctx.params.rest }) }),
);

// '/users/:id' and '/files/*' become Bun.serve routes;
// anything else falls back to fetch
const server = serveBun(app, {
  port: 3000,
  idleTimeout: 30, // forwarded to Bun.serve as is
});

console.log('listening on', server.port);
// later: server.stop();`;

export const bun: PackageLanding = {
  slug: 'bun',
  name: '@tupik/bun',
  icon: 'zap',
  tagline: l("Serve a Tupik app with Bun.serve and Bun's own router.", 'Sirva um app Tupik com o Bun.serve e o roteador do próprio Bun.'),
  title: l('Bun picks the route, ', 'O Bun escolhe a rota, '),
  accent: l('Tupik answers it.', 'o Tupik responde.'),
  lead: l(
    "The app's paths go to `Bun.serve({ routes })`, so Bun's native router does the matching. The native `Request` reaches your app untouched, and paths Bun cannot express fall back to `fetch`.",
    'Os caminhos do app vão para o `Bun.serve({ routes })`, então o roteador nativo do Bun faz a escolha. O `Request` nativo chega ao app sem conversão, e os caminhos que o Bun não consegue expressar caem no `fetch`.',
  ),
  description: l(
    "Bun adapter for Tupik: serveBun registers the app's paths as native Bun.serve routes, keeps fetch as fallback and forwards every other Bun.serve option.",
    'Adaptador Bun do Tupik: o serveBun registra os caminhos do app como rotas nativas do Bun.serve, mantém o fetch de reserva e repassa todas as outras opções do Bun.serve.',
  ),
  install: 'bun add @tupik/bun',
  docs: { label: l('Read the Edge and Bun guide', 'Ler o guia de Edge e Bun'), href: '/docs/edge-bun/' },
  facts: [
    { value: l('1.4.5', '1.4.5'), label: l('Bun version verified', 'versão do Bun verificada') },
    { value: l('0', '0'), label: l('request conversions', 'conversões de requisição') },
    { value: l('4', '4'), label: l('functions, one call to start', 'funções, uma chamada para subir') },
    { value: l('1', '1'), label: l('dependency: @tupik/core', 'dependência: @tupik/core') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What the adapter does', 'O que o adaptador faz'),
      title: l("Bun's router, Tupik's rules", 'O roteador do Bun, as regras do Tupik'),
      lead: l('Bun does the matching. Hooks, access, validation and 405 still come from the app.', 'O Bun faz a escolha da rota. Hooks, access, validação e 405 continuam sendo tratados pelo app.'),
    },
    items: [
      {
        id: 'routes',
        icon: 'navigation',
        wide: true,
        title: l('Native routes from your app', 'Rotas nativas a partir do seu app'),
        text: l(
          "`serveBun` reads the registered paths and hands them to `Bun.serve({ routes })`. Every entry points at the same handler, so the app's pipeline answers exactly as it would through `fetch`.",
          'O `serveBun` lê os caminhos registrados e entrega ao `Bun.serve({ routes })`. Toda entrada aponta para o mesmo handler, então o pipeline do app responde exatamente como responderia pelo `fetch`.',
        ),
      },
      {
        id: 'fallback',
        icon: 'repeat',
        title: l('A fallback for the rest', 'Reserva para o resto'),
        text: l(
          '`toBunPath` returns `undefined` for a path Bun cannot express. Those requests, and unknown paths, go through `fetch`.',
          'O `toBunPath` devolve `undefined` para um caminho que o Bun não sabe expressar. Essas requisições, e os caminhos desconhecidos, passam pelo `fetch`.',
        ),
      },
      {
        id: 'no-conversion',
        icon: 'arrow-right',
        title: l('The native Request, as is', 'O Request nativo, do jeito que veio'),
        text: l('Bun already speaks the Fetch API, so the adapter passes the request straight to the app.', 'O Bun já fala a Fetch API, então o adaptador passa a requisição diretamente ao app.'),
      },
      {
        id: 'sync',
        icon: 'activity',
        title: l('No extra await', 'Sem await sobrando'),
        text: l('When the app has `handle`, Bun gets the `Response` itself whenever nothing had to wait.', 'Quando o app tem `handle`, o Bun recebe o próprio `Response` sempre que nada precisou esperar.'),
      },
      {
        id: 'options',
        icon: 'sliders',
        title: l('Every Bun.serve option', 'Todas as opções do Bun.serve'),
        text: l('`tls`, `idleTimeout`, `maxRequestBodySize`, `development` and the rest are forwarded unchanged.', '`tls`, `idleTimeout`, `maxRequestBodySize`, `development` e as demais são repassadas sem mudança.'),
      },
      {
        id: 'bare',
        icon: 'code',
        title: l('A bare handler when you want it', 'Um handler puro quando quiser'),
        text: l('`createBunHandler(app)` is a plain `fetch` for a `Bun.serve` call you write yourself.', '`createBunHandler(app)` é um `fetch` simples para uma chamada de `Bun.serve` escrita por você.'),
      },
      {
        id: 'tests',
        icon: 'check-circle',
        wide: true,
        title: l('Testable outside Bun', 'Testável fora do Bun'),
        text: l(
          'The runtime is injectable through the `bun` option, so tests run under Node. Without Bun and without that option, `serveBun` throws a clear error instead of starting nothing.',
          'O runtime pode ser injetado pela opção `bun`, então os testes rodam no Node. Sem Bun e sem essa opção, o `serveBun` lança um erro claro em vez de não subir nada.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('One call, then `bun run`', 'Uma chamada, depois `bun run`'),
      lead: l('Named wildcards like `*rest` become the anonymous `*` that Bun understands.', 'Curingas com nome, como `*rest`, viram o `*` anônimo que o Bun entende.'),
    },
    points: [
      l('`server.port` holds the port the OS picked when `port` is 0.', '`server.port` traz a porta que o sistema escolheu quando `port` é 0.'),
      l('`fetch` and `routes` belong to the adapter; set everything else.', '`fetch` e `routes` são do adaptador; o resto você define.'),
      l('Same app, same code as on Node.js or the edge.', 'O mesmo app, o mesmo código do Node.js ou do edge.'),
    ],
    code: usage,
    label: 'server.ts',
  },
  cta: {
    title: l('Move the app to Bun in one import', 'Leve o app para o Bun com um import'),
    lead: l('Install it, call `serveBun(app)` and run the file with Bun.', 'Instale, chame `serveBun(app)` e rode o arquivo com o Bun.'),
  },
};

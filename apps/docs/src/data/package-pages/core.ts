import { l } from '../i18n';
import type { PackageLanding } from './types';
import { SIZES, kilobytes, measuredOn } from '../tupik-measurements';

const usage = `import { createApp, createModule } from '@tupik/core';

const users = createModule('/users')
  .get('/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params.id }) })
  .post('/', {
    access: 'authenticated',
    handler: (ctx) => ctx.status(201).json({ by: ctx.principal.id }),
  });

const app = createApp({
  authenticate: (ctx) => findUser(ctx.req.headers.get('authorization')) ?? null,
}).register(users);

// app.fetch is the universal port: drivers, tests and edge runtimes call it
const response = await app.fetch(new Request('http://localhost/users/42'));
console.log(response.status, await response.json()); // 200 { id: '42' }`;

export const core: PackageLanding = {
  slug: 'core',
  name: '@tupik/core',
  icon: 'cpu',
  tagline: l('Router, modules and app engine on Web Standards, with zero dependencies.', 'Roteador, módulos e motor da app sobre Web Standards, sem dependências.'),
  title: l('The whole framework core, ', 'O núcleo inteiro do framework, '),
  accent: l('zero dependencies.', 'sem dependências.'),
  lead: l(
    'A Radix Tree router, fluent modules, a middleware pipeline and the app engine, built on Request and Response. It never imports node:*, so one app runs on Node.js, Bun and Cloudflare Workers.',
    'Um roteador Radix Tree, módulos fluentes, um pipeline de middleware e o motor da app, feitos sobre Request e Response. Nunca importa node:*, então a mesma app roda em Node.js, Bun e Cloudflare Workers.',
  ),
  description: l(
    'Zero-dependency core of the Tupik framework: Radix Tree router, typed modules, middleware pipeline, error catalog and data classes on Web Standards.',
    'Núcleo sem dependências do framework Tupik: roteador Radix Tree, módulos tipados, pipeline de middleware, catálogo de erros e classes de dado sobre Web Standards.',
  ),
  install: 'npm i @tupik/core',
  docs: { label: l('Read the router docs', 'Ler a documentação do roteador'), href: '/docs/router/' },
  facts: [
    { value: l('0', '0'), label: l('runtime dependencies', 'dependências em produção') },
    { value: l('30', '30'), label: l('runtime exports, plus the types', 'exports de runtime, além dos tipos') },
    {
      value: kilobytes(SIZES.coreGzip),
      label: l('the whole build, gzipped', 'o build inteiro, com gzip'),
      condition: l(`dist/index.mjs · gzip · ${measuredOn}`, `dist/index.mjs · gzip · ${measuredOn}`),
    },
    { value: l('3', '3'), label: l('runtimes: Node.js, Bun, Workers', 'runtimes: Node.js, Bun, Workers') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this core', 'Por que este núcleo'),
      title: l('Small surface, strict defaults', 'Superfície pequena, padrões rígidos'),
      lead: l('No decorators, no reflection, no global state. Routes are plain values you can read.', 'Sem decorators, sem reflection, sem estado global. Rotas são valores simples que dá para ler.'),
    },
    items: [
      {
        id: 'access',
        icon: 'shield-check',
        wide: true,
        title: l('Every route declares access', 'Toda rota declara o acesso'),
        text: l(
          'A route without `access` does not compile and `register` throws. Pick `public`, `authenticated`, a policy or an owner rule, and the check runs after the middleware.',
          'Rota sem `access` não compila e o `register` lança erro. Escolha `public`, `authenticated`, uma política ou uma regra de dono, e a checagem roda depois do middleware.',
        ),
      },
      {
        id: 'router',
        icon: 'navigation',
        title: l('Radix Tree router', 'Roteador Radix Tree'),
        text: l('`RadixRouter` works on its own too. `matchInto` reuses a state object, so matching does not allocate in steady state.', 'O `RadixRouter` também funciona sozinho. O `matchInto` reaproveita um objeto de estado, então o casamento não aloca memória em regime.'),
      },
      {
        id: 'modules',
        icon: 'layers',
        title: l('Fluent modules', 'Módulos fluentes'),
        text: l('`createModule(prefix)` chains `get`, `post`, `use` and `access`. `register` is all or nothing: one refused route registers none.', '`createModule(prefix)` encadeia `get`, `post`, `use` e `access`. O `register` é tudo ou nada: uma rota recusada não registra nenhuma.'),
      },
      {
        id: 'fetch',
        icon: 'globe',
        title: l('One fetch port', 'Uma porta fetch'),
        text: l('`app.fetch(request)` is what drivers, tests and edge runtimes call. No socket needed to test a route.', '`app.fetch(request)` é o que drivers, testes e runtimes de borda chamam. Nenhum socket para testar uma rota.'),
      },
      {
        id: 'errors',
        icon: 'alert-triangle',
        title: l('Typed error catalog', 'Catálogo de erros tipado'),
        text: l('`defineErrors` lists the codes a route may fail with, and `ctx.fail` answers them as RFC 9457 problem details.', '`defineErrors` lista os códigos com que uma rota pode falhar, e o `ctx.fail` responde com problem details da RFC 9457.'),
      },
      {
        id: 'schema',
        icon: 'check-circle',
        title: l('Standard Schema input', 'Entrada com Standard Schema'),
        text: l('`schema: { body, query, params, headers, response }` takes Zod, Valibot or any Standard Schema v1 library.', '`schema: { body, query, params, headers, response }` aceita Zod, Valibot ou qualquer biblioteca Standard Schema v1.'),
      },
      {
        id: 'classes',
        icon: 'lock',
        wide: true,
        title: l('Data classes on the field', 'Classes de dado no campo'),
        text: l(
          '`classify` marks fields as `pii`, `health` or `secret`. Derived schemas keep the mark, `secret` fields are cut from returned objects and `ctx.json`, and OpenAPI, the audit and tracing read the same marks.',
          '`classify` marca campos como `pii`, `health` ou `secret`. Schemas derivados mantêm a marca, campos `secret` são cortados dos objetos devolvidos e do `ctx.json`, e OpenAPI, auditoria e tracing leem as mesmas marcas.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('A module, an app, a request', 'Um módulo, uma app, uma requisição'),
      lead: l('This runs as is in a test file, with no server started.', 'Isto roda do jeito que está num arquivo de teste, sem subir servidor.'),
    },
    points: [
      l('Handlers return an object, a string, a `Response` or use `ctx.json`, `ctx.status` and `ctx.redirect`.', 'Handlers devolvem objeto, string, `Response` ou usam `ctx.json`, `ctx.status` e `ctx.redirect`.'),
      l('`authenticate` runs on demand, once per request, and `access` reuses the result.', 'O `authenticate` roda sob demanda, uma vez por requisição, e o `access` reaproveita o resultado.'),
      l('ESM only, Node.js 22.12 or later, Bun or Workers, TypeScript 5.4+.', 'Só ESM, Node.js 22.12 ou mais novo, Bun ou Workers, TypeScript 5.4+.'),
    ],
    code: usage,
    label: 'app.ts',
  },
  cta: {
    title: l('Start from the core', 'Comece pelo núcleo'),
    lead: l('Install it, register one module and call app.fetch.', 'Instale, registre um módulo e chame o app.fetch.'),
  },
};

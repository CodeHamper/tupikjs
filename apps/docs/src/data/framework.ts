import { l, type Localized } from './i18n';
import type { Benefit, CatalogItem, Fact, Step } from './landing';
import { exampleApps } from './content/examples';
import { bilingual } from '../lib/numbers';
import { DRIVERS, MEASURED, ROUTER, SIZES, driversMethod, kilobytes, measuredOn, nanoseconds, percentMore, thousands } from './tupik-measurements';

/**
 * Dados da apresentação do framework (/framework/). As medições vêm de data/tupik-measurements.ts; a condição
 * (comando, versão do Tupik, commit, Node e data) fica visível sob cada número.
 */

/** Comando ou texto igual nos dois idiomas. */
const same = (text: string): Localized => l(text, text);
const gate = nanoseconds(ROUTER.gateWorst);
const nodePost = thousands(DRIVERS.node.post.reqPerSec);
const nodeGet = thousands(DRIVERS.node.get.reqPerSec);
const workersGet = thousands(DRIVERS.workers4.get.reqPerSec);
const uwsGain = percentMore(DRIVERS.uws.post, DRIVERS.node.post);
const tests = bilingual(SIZES.tests);

export const measured: readonly Fact[] = [
  {
    value: l(tests.en, tests.pt),
    label: l(`tests passing in ${SIZES.testFiles} files`, `testes passando em ${SIZES.testFiles} arquivos`),
    condition: same(`pnpm test · ${measuredOn}`),
  },
  {
    value: kilobytes(SIZES.coreGzip),
    label: l('@tupik/core ESM, gzip (limit 18.6 kB)', '@tupik/core ESM, gzip (limite 18,6 kB)'),
    condition: same(`pnpm size:core → ${SIZES.coreGzip} · ${measuredOn}`),
  },
  {
    value: gate,
    label: l('worst RadixRouter.match() in the CI gate (limit 200 ns)', 'pior RadixRouter.match() no gate de CI (limite 200 ns)'),
    condition: same(`pnpm bench:ci · ${measuredOn}`),
  },
  {
    value: nodePost,
    label: l('req/s on a POST with a validated JSON body, one Node.js process', 'req/s num POST com corpo JSON validado, um processo Node.js'),
    condition: l(`pnpm bench:drivers · ${driversMethod.en} · ${measuredOn}`, `pnpm bench:drivers · ${driversMethod.pt} · ${measuredOn}`),
  },
  {
    value: workersGet,
    label: l(`req/s on a JSON GET with serve({ workers: 4 }), against ${nodeGet.en} with one process`, `req/s num GET JSON com serve({ workers: 4 }), contra ${nodeGet.pt} com um processo`),
    condition: l(`pnpm bench:drivers · ${driversMethod.en} · ${measuredOn}`, `pnpm bench:drivers · ${driversMethod.pt} · ${measuredOn}`),
  },
  {
    value: kilobytes(SIZES.argon2WasmGzip),
    label: l('Argon2id WebAssembly in @tupik/password, gzip', 'Argon2id em WebAssembly no @tupik/password, gzip'),
    condition: same(`gzip -c packages/password/wasm/argon2.wasm | wc -c → ${SIZES.argon2WasmGzip} · ${measuredOn}`),
  },
  {
    value: l('0', '0'),
    label: l('runtime dependencies in @tupik/core', 'dependências de runtime no @tupik/core'),
    condition: same(`pnpm --filter @tupik/core list --prod --depth 0 · ${measuredOn}`),
  },
];

/** O que torna o Tupik seguro por construção. */
export const pillars: readonly Benefit[] = [
  {
    id: 'access',
    icon: 'lock',
    wide: true,
    title: l('Access is mandatory', 'Acesso é obrigatório'),
    text: l(
      "Every route declares `access`: `'public'`, `'authenticated'`, a policy or an owner rule. A route without it does not compile, and the app does not start. An owner check answers 404 for someone else's record, so a forgotten authorization (BOLA) is not a silent bug.",
      "Toda rota declara `access`: `'public'`, `'authenticated'`, uma política ou uma regra de dono. Uma rota sem essa declaração não compila, e o app não sobe. A checagem de dono responde 404 para o registro de outra pessoa, então uma autorização esquecida (BOLA) não vira bug silencioso.",
    ),
    links: [{ href: '/docs/security/', label: l('Security model', 'Modelo de segurança') }],
  },
  {
    id: 'data-classes',
    icon: 'shield-check',
    title: l('Data has a class', 'Dado tem classe'),
    text: l(
      '`classify` marks fields as `pii`, `health` or `secret`. Undeclared fields and `secret` fields are removed from what a handler returns or passes to `ctx.json`. Tracing, MCP tools, OpenAPI and the audit all read the same marks.',
      '`classify` marca campos como `pii`, `health` ou `secret`. Campos não declarados e campos `secret` são removidos do que o handler devolve ou passa ao `ctx.json`. O tracing, as ferramentas MCP, o OpenAPI e a auditoria leem as mesmas marcas.',
    ),
    links: [{ href: '/docs/security/', label: l('Data classes', 'Classes de dado') }],
  },
  {
    id: 'ci',
    icon: 'check-circle',
    title: l('CI checks what review misses', 'O CI confere o que a revisão deixa passar'),
    text: l(
      '`tupik audit` flags public routes with personal data and ids without an owner rule. `tupik fuzz` sends hostile input and ids of other users. `tupik-lint` reads the handlers for injection, unscoped lookups, raw rows and secrets in code.',
      'O `tupik audit` aponta rotas públicas com dado pessoal e ids sem regra de dono. O `tupik fuzz` envia entradas hostis e ids de outros usuários. O `tupik-lint` procura nos handlers injeção, consultas sem escopo de dono, linhas cruas e segredos no código.',
    ),
    links: [
      { href: '/docs/audit/', label: l('tupik audit', 'tupik audit') },
      { href: '/docs/security-testing/', label: l('tupik fuzz', 'tupik fuzz') },
      { href: '/docs/lint/', label: l('tupik-lint', 'tupik-lint') },
    ],
  },
  {
    id: 'lgpd',
    icon: 'file-text',
    wide: true,
    title: l('LGPD and GDPR from the code', 'LGPD e GDPR a partir do código'),
    text: l(
      '`tupik data-map` lists which routes receive and return which personal data. `defineSubjectRequests` adds the export and erase routes for data subject requests. They sit behind a login.',
      'O `tupik data-map` lista quais rotas recebem e devolvem quais dados pessoais. O `defineSubjectRequests` cria as rotas para exportar e apagar os dados nos pedidos do titular, protegidas por login.',
    ),
    links: [{ href: '/docs/data-map/', label: l('Personal data map', 'Mapa de dados pessoais') }],
  },
];

/** Pontos ao lado do exemplo de código da home. */
export const showcasePoints: readonly Localized[] = [
  l("`access` is part of the route. Remove it and `tsc` fails; `register` also throws at startup.", '`access` faz parte da rota. Se você tirar, o `tsc` falha; o `register` também lança um erro na inicialização.'),
  l("`owner` returns the record's owner id. Another user gets 404, not the note.", '`owner` devolve o id do dono do registro. Outro usuário recebe 404, não a nota.'),
  l('`classify` marks `diagnosis` as `health`. Undeclared fields are cut from the response.', '`classify` marca `diagnosis` como `health`. Campos não declarados saem da resposta.'),
  l("`defineErrors` declares the codes once. `ctx.fail('NOTE_LOCKED')` answers with `problem+json`, and the client gets the code typed.", "`defineErrors` declara os códigos uma vez. `ctx.fail('NOTE_LOCKED')` responde com `problem+json`, e o cliente recebe o código tipado."),
];

/** Exemplo da home, conferido com tsc (strict, noUncheckedIndexedAccess) contra packages/core/src. */
export const homeExample = `import { classify, createApp, createModule, defineErrors } from '@tupik/core';
import * as s from '@tupik/schema/builders';
import { db, sessions } from './store'; // «your data layer|sua camada de dados»

// «diagnosis is health data: logs, traces and MCP tools hide it|diagnosis é dado de saúde: logs, traces e MCP escondem»
const Note = classify(
  s.object({ id: s.string(), title: s.string(), diagnosis: s.string() }),
  { diagnosis: 'health' },
);

const errors = defineErrors({
  NOTE_GONE: { status: 404, title: 'Note not found' },
  NOTE_LOCKED: { status: 423, title: 'Note is locked' },
});

const notes = createModule('/notes').get('/:id', {
  // «only the owner reads it; anyone else gets 404|só o dono lê; qualquer outro recebe 404»
  access: { owner: async (ctx) => (await db.note(ctx.params.id))?.ownerId },
  schema: { params: s.object({ id: s.string() }), response: { 200: Note } },
  errors: [errors.NOTE_GONE, errors.NOTE_LOCKED],
  handler: async (ctx) => {
    const note = await db.note(ctx.params.id);
    if (note === undefined) return ctx.fail('NOTE_GONE'); // «deleted after the owner check|apagada depois da checagem do dono»
    if (note.locked) return ctx.fail('NOTE_LOCKED');
    return note; // «ownerId is not declared, so it is cut|ownerId não está declarado, então é cortado»
  },
});

export const app = createApp({
  authenticate: (ctx) =>
    sessions.userFor(ctx.req.headers.get('authorization')),
}).register(notes);`;

/** Runtimes verificados por smoke test real; o nome do pacote vira o selo do cartão. */
export const runtimes: readonly CatalogItem[] = [
  {
    name: 'Node.js 22/24',
    badge: l('@tupik/node', '@tupik/node'),
    code: 'serve(app, { port, workers })',
    href: '/docs/node/',
    text: l('Verified on Node.js 22.12+ and 24. It uses `node:http`, with backpressure, a body limit and optional cluster workers.', 'Verificado no Node.js 22.12+ e 24. Usa `node:http`, com backpressure, limite de corpo e workers de cluster opcionais.'),
  },
  {
    name: 'Bun',
    badge: l('@tupik/bun', '@tupik/bun'),
    code: 'serveBun(app, { port })',
    href: '/docs/edge-bun/',
    text: l('Verified on Bun 1.4.5: routes go to `Bun.serve({ routes })`, with `fetch` as fallback.', 'Verificado no Bun 1.4.5: as rotas vão para `Bun.serve({ routes })`, com `fetch` de reserva.'),
  },
  {
    name: 'uWebSockets.js',
    badge: l('@tupik/uws', '@tupik/uws'),
    code: 'serveUws(app, { port })',
    href: '/docs/node/',
    text: l(
      `Verified on Node.js 22 and 24 with uWebSockets.js 20.72.0: same behavior as \`@tupik/node\`, WebSocket included, about ${uwsGain}% more requests per second than \`@tupik/node\` on \`POST /echo\` (Tupik ${MEASURED.version}).`,
      `Verificado no Node.js 22 e 24 com uWebSockets.js 20.72.0: mesmo comportamento do \`@tupik/node\`, WebSocket incluso, cerca de ${uwsGain}% mais requisições por segundo que o \`@tupik/node\` em \`POST /echo\` (Tupik ${MEASURED.version}).`,
    ),
  },
  {
    name: 'Cloudflare Workers',
    badge: l('@tupik/edge', '@tupik/edge'),
    code: 'createEdgeWorker(app)',
    href: '/docs/edge-bun/',
    text: l('Verified on Workers: `fetch(request, env, ctx)` goes straight into the app.', 'Verificado no Workers: `fetch(request, env, ctx)` entra direto no app.'),
  },
  {
    name: 'Deno',
    badge: l('@tupik/edge', '@tupik/edge'),
    code: 'Deno.serve(toEdgeHandler(app))',
    href: '/docs/edge-bun/',
    text: l('Verified on Deno 2.9.6 by a real smoke test; read configuration with `Deno.env`.', 'Verificado no Deno 2.9.6 por um smoke test real; leia a configuração com `Deno.env`.'),
  },
  {
    name: 'Fastly',
    badge: l('@tupik/edge', '@tupik/edge'),
    code: "addEventListener('fetch', ...)",
    href: '/docs/edge-bun/',
    text: l(
      'Verified on Viceroy 0.23.0 (@fastly/js-compute 4.3.0) by a real smoke test; read configuration with `fastly:env`.',
      'Verificado no Viceroy 0.23.0 (@fastly/js-compute 4.3.0) por um smoke test real; leia a configuração com `fastly:env`.',
    ),
  },
];

/** Pacotes publicados; cada cartão leva à referência da API. */
const pkg = (name: string, text: Localized): CatalogItem => ({ name, text, href: `/docs/api/#${name.replace('@tupik/', '')}` });

export const packages: readonly CatalogItem[] = [
  pkg('@tupik/core', l('Router, access rules, data classes, error catalog, modules and app', 'Roteador, regras de acesso, classes de dado, catálogo de erros, módulos e app')),
  pkg('@tupik/schema', l('Standard Schema v1, RFC 9457 problems, Ajv/TypeBox/typia adapters', 'Standard Schema v1, problemas RFC 9457, adaptadores Ajv/TypeBox/typia')),
  pkg('@tupik/node', l('node:http driver, fast path, cluster workers and native WebSocket', 'Driver node:http, fast path, workers de cluster e WebSocket nativo')),
  pkg('@tupik/edge', l('Cloudflare Workers, Deno and Fastly Compute adapter (Fetch handler)', 'Adaptador Cloudflare Workers, Deno e Fastly Compute (handler Fetch)')),
  pkg('@tupik/bun', l('Bun.serve adapter with native routes', 'Adaptador Bun.serve com rotas nativas')),
  pkg('@tupik/uws', l(`uWebSockets.js server: about ${uwsGain}% more requests per second than @tupik/node on POST /echo (${MEASURED.version})`, `Servidor uWebSockets.js: cerca de ${uwsGain}% mais requisições por segundo que o @tupik/node em POST /echo (${MEASURED.version})`)),
  pkg('@tupik/hono', l('Mount a Tupik app inside Hono and migrate route by route', 'Monta um app Tupik dentro do Hono e migra rota a rota')),
  pkg('@tupik/client', l('Typed RPC client with typed error codes, SSE and WebSocket', 'Cliente RPC tipado com códigos de erro tipados, SSE e WebSocket')),
  pkg('@tupik/openapi', l('OpenAPI 3.1, contract check, tupik audit and tupik data-map', 'OpenAPI 3.1, checagem de contrato, tupik audit e tupik data-map')),
  pkg('@tupik/middleware', l('29 middlewares: session, csrf, tenant, rateLimit, jwt, webhookSignature, idempotency, edgeCache, tracing and more', '29 middlewares: session, csrf, tenant, rateLimit, jwt, webhookSignature, idempotency, edgeCache, tracing e outros')),
  pkg('@tupik/infra', l('Storage, JSON logger with redaction, trace helpers', 'Storage, logger JSON com redação, helpers de trace')),
  pkg('@tupik/env', l('Env vars, secrets and bindings validated at startup', 'Variáveis, segredos e bindings validados na inicialização')),
  pkg('@tupik/password', l('Argon2id in WebAssembly for Workers, Node.js and Bun', 'Argon2id em WebAssembly para Workers, Node.js e Bun')),
  pkg('@tupik/lint', l('tupik-lint: security lint of handlers on the Oxc parser', 'tupik-lint: lint de segurança dos handlers com o parser Oxc')),
  pkg('@tupik/mcp', l('MCP server from your routes, same access rules', 'Servidor MCP a partir das rotas, mesmas regras de acesso')),
  pkg('@tupik/testing', l('In-process tests, generated access tests and tupik fuzz', 'Testes sem socket, testes de acesso gerados e tupik fuzz')),
  pkg('create-tupik', l('Project scaffolder with AGENTS.md and llms.txt', 'Gerador de projeto com AGENTS.md e llms.txt')),
];

/** Caminho de uma requisição; a ordem segue o motor em packages/core/src/app.ts. */
export const stages: readonly Step[] = [
  {
    id: 'schema',
    name: l('Validate', 'Validar'),
    body: l(
      '`body`, `query`, `params` and `headers` are checked against the route schema. Invalid input is a 400 problem before any of your code runs.',
      '`body`, `query`, `params` e `headers` são conferidos pelo schema da rota. Entrada inválida vira um problema 400 antes de qualquer código seu rodar.',
    ),
  },
  {
    id: 'access',
    name: l('Authorize', 'Autorizar'),
    body: l(
      '`authenticate` finds the principal. Then `check` and `owner` run, and they can answer 401, 403 or 404 before the handler.',
      '`authenticate` identifica o principal. Depois, `check` e `owner` rodam e podem responder 401, 403 ou 404, antes do handler.',
    ),
  },
  {
    id: 'handler',
    name: l('Handle', 'Tratar'),
    body: l(
      'The handler gets typed input and `ctx.principal`. Declared errors go out with `ctx.fail(code)`.',
      'O handler recebe entrada tipada e `ctx.principal`. Os erros declarados são enviados com `ctx.fail(code)`.',
    ),
  },
  {
    id: 'response',
    name: l('Shape', 'Moldar'),
    body: l(
      'The response schema removes undeclared fields and secret ones. The same schema types the client and OpenAPI.',
      'O schema de resposta remove os campos não declarados e os campos secret. O mesmo schema tipa o cliente e gera o OpenAPI.',
    ),
  },
];

/** Apps de exemplo do repositório, como cartões. */
const toBackticks = (text: string) => text.replace(/<\/?code>/g, '`');
export const examples: readonly CatalogItem[] = exampleApps.map((app) => ({
  name: app.name,
  text: l(toBackticks(app.summary.en), toBackticks(app.summary.pt)),
  href: app.url,
}));

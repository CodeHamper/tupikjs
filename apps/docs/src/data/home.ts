import { l, type Localized } from './i18n';

/**
 * Dados da home. Medições de docs/PROGRESS.md (Fases 1, 2, 4, 6 e 7), todas em
 * 2026-12-01 no Node 24.21.0; a condição fica visível sob cada número.
 */

export interface Measured {
  value: Localized;
  label: Localized;
  /** Condição visível: comando e data da medição. */
  condition: string;
}

const when = 'Node 24.21.0 · 2026-12-01';

export const measured: readonly Measured[] = [
  {
    value: l('1,332', '1.332'),
    label: l('tests passing in 124 files', 'testes passando em 124 arquivos'),
    condition: `pnpm test · ${when}`,
  },
  {
    value: l('18.3 kB', '18,3 kB'),
    label: l('@tupik/core ESM, gzip (limit 18.5 kB)', '@tupik/core ESM, gzip (limite 18,5 kB)'),
    condition: `pnpm size:core → 18311 · ${when}`,
  },
  {
    value: l('~85 ns', '~85 ns'),
    label: l('worst RadixRouter.match() in the CI gate (limit 200 ns)', 'pior RadixRouter.match() no gate de CI (limite 200 ns)'),
    condition: `pnpm bench:ci → 85.0 ns · ${when}`,
  },
  {
    value: l('1.00 to 1.07', '1,00 a 1,07'),
    label: l('Tupik on Node vs Hono on Node, req/s ratio', 'Tupik no Node vs Hono no Node, razão de req/s'),
    condition: `pnpm bench:parity, 3 rounds · ${when}`,
  },
  {
    value: l('9.0k → 12.0k', '9,0k → 12,0k'),
    label: l('req/s on a POST with a validated JSON body, before and after the Phase 7 driver work (one body stream instead of three)', 'req/s num POST com corpo JSON validado, antes e depois do trabalho da Fase 7 no driver (um stream de corpo no lugar de três)'),
    condition: `Phase 7 before/after run, autocannon, 8 interleaved rounds · ${when}`,
  },
  {
    value: l('≈ 68k', '≈ 68k'),
    label: l('req/s with serve({ workers: 4 }), against ≈ 26k with one process', 'req/s com serve({ workers: 4 }), contra ≈ 26k com um processo'),
    condition: `serve({ workers: 4, reusePort }) · Linux · ${when}`,
  },
  {
    value: l('12.9 kB', '12,9 kB'),
    label: l('Argon2id WebAssembly in @tupik/password, gzip', 'Argon2id em WebAssembly no @tupik/password, gzip'),
    condition: `gzip -c packages/password/wasm/argon2.wasm | wc -c → 12927 · ${when}`,
  },
  {
    value: l('0', '0'),
    label: l('runtime dependencies in @tupik/core', 'dependências de runtime no @tupik/core'),
    condition: `pnpm --filter @tupik/core list --depth 0 · ${when}`,
  },
];

export interface Pillar {
  title: Localized;
  body: Localized;
  links: readonly { href: string; label: Localized }[];
}

/** O que torna o Tupik seguro por construção. */
export const pillars: readonly Pillar[] = [
  {
    title: l('Access is mandatory', 'Acesso é obrigatório'),
    body: l(
      "Every route declares access: 'public', 'authenticated', a policy or an owner rule. A route without it does not compile and the app does not start. An owner check answers 404 for someone else's record, so a forgotten authorization (BOLA) is not a silent bug.",
      "Toda rota declara access: 'public', 'authenticated', uma política ou uma regra de dono. Rota sem regra não compila e o app não sobe. A checagem de dono responde 404 para o registro de outra pessoa, então uma autorização esquecida (BOLA) não vira bug silencioso.",
    ),
    links: [{ href: '/docs/security/', label: l('Security model', 'Modelo de segurança') }],
  },
  {
    title: l('Data has a class', 'Dado tem classe'),
    body: l(
      'classify marks fields as pii, health or secret. Fields the response schema does not declare are cut, a secret never leaves, and tracing, MCP tools, OpenAPI and the audit read the same marks.',
      'classify marca campos como pii, health ou secret. Campos que o schema de resposta não declara são cortados, um secret nunca sai, e tracing, ferramentas MCP, OpenAPI e a auditoria leem as mesmas marcas.',
    ),
    links: [{ href: '/docs/security/', label: l('Data classes', 'Classes de dado') }],
  },
  {
    title: l('CI checks what review misses', 'O CI confere o que a revisão deixa passar'),
    body: l(
      'tupik audit flags public routes with personal data and ids without an owner rule. tupik fuzz sends hostile input and ids of other users. tupik-lint reads the handlers for unscoped lookups, raw rows and secrets in code.',
      'O tupik audit aponta rota pública com dado pessoal e id sem regra de dono. O tupik fuzz manda entrada hostil e ids de outros usuários. O tupik-lint lê os handlers atrás de consulta sem dono, linha crua e segredo no código.',
    ),
    links: [
      { href: '/docs/audit/', label: l('tupik audit', 'tupik audit') },
      { href: '/docs/security-testing/', label: l('tupik fuzz', 'tupik fuzz') },
      { href: '/docs/lint/', label: l('tupik-lint', 'tupik-lint') },
    ],
  },
  {
    title: l('LGPD and GDPR from the code', 'LGPD e GDPR a partir do código'),
    body: l(
      'tupik data-map lists which route receives and returns which personal data. defineSubjectRequests adds the export and erase routes for data subject requests, behind a login.',
      'O tupik data-map lista que rota recebe e devolve que dado pessoal. O defineSubjectRequests cria as rotas de exportar e apagar dos pedidos do titular, atrás de login.',
    ),
    links: [{ href: '/docs/data-map/', label: l('Personal data map', 'Mapa de dados pessoais') }],
  },
];

/** Pontos ao lado do exemplo de código da home. */
export const showcasePoints: readonly Localized[] = [
  l("access is part of the route. Remove it and tsc fails; register also throws at startup.", 'access faz parte da rota. Tire e o tsc falha; o register também lança erro na subida.'),
  l("owner returns the record's owner id. Another user gets 404, not the note.", 'owner devolve o id do dono do registro. Outro usuário recebe 404, não a nota.'),
  l('classify marks diagnosis as health. Undeclared fields are cut from the response.', 'classify marca diagnosis como health. Campos não declarados saem da resposta.'),
  l("defineErrors declares codes once; ctx.fail('NOTE_LOCKED') answers problem+json and the client gets the code typed.", "defineErrors declara os códigos uma vez; ctx.fail('NOTE_LOCKED') responde problem+json e o cliente recebe o código tipado."),
];

/** Exemplo da home, conferido com tsc (strict, noUncheckedIndexedAccess) contra packages/core/src. */
export const homeExample = `import { classify, createApp, createModule, defineErrors } from '@tupik/core';
import { z } from 'zod';

// «diagnosis is health data: logs, traces and MCP tools hide it|diagnosis é dado de saúde: logs, traces e MCP escondem»
const Note = classify(z.object({ id: z.string(), title: z.string(), diagnosis: z.string() }), {
  diagnosis: 'health',
});

const errors = defineErrors({ NOTE_LOCKED: { status: 423, title: 'Note is locked' } });

const notes = createModule('/notes').get('/:id', {
  // «only the owner reads it; anyone else gets 404|só o dono lê; qualquer outro recebe 404»
  access: { owner: async (ctx) => (await db.note(ctx.params.id))?.ownerId },
  schema: { params: z.object({ id: z.string() }), response: { 200: Note } },
  errors: [errors.NOTE_LOCKED],
  handler: async (ctx) => {
    const note = await db.note(ctx.params.id);
    if (note === undefined || note.locked) return ctx.fail('NOTE_LOCKED');
    return note; // «ownerId is not declared, so it is cut|ownerId não está declarado, então é cortado»
  },
});

export const app = createApp({
  authenticate: (ctx) => sessions.userFor(ctx.req.headers.get('authorization')),
}).register(notes);`;

export interface Runtime {
  name: string;
  pkg: string;
  entry: string;
  status: 'verified' | 'untested';
  note: Localized;
}

export const runtimes: readonly Runtime[] = [
  {
    name: 'Node.js 22/24',
    pkg: '@tupik/node',
    entry: 'serve(app, { port, workers })',
    status: 'verified',
    note: l('Verified on Node.js 22.12+ and 24: node:http with backpressure, a body limit and optional cluster workers.', 'Verificado no Node.js 22.12+ e 24: node:http com backpressure, limite de corpo e workers de cluster opcionais.'),
  },
  {
    name: 'Bun',
    pkg: '@tupik/bun',
    entry: 'serveBun(app, { port })',
    status: 'verified',
    note: l('Verified on Bun 1.4.5: routes go to Bun.serve({ routes }), with fetch as fallback.', 'Verificado no Bun 1.4.5: as rotas vão para Bun.serve({ routes }), com fetch de reserva.'),
  },
  {
    name: 'Cloudflare Workers',
    pkg: '@tupik/edge',
    entry: 'createEdgeWorker(app)',
    status: 'verified',
    note: l('Verified on Workers: fetch(request, env, ctx) goes straight into the app.', 'Verificado no Workers: fetch(request, env, ctx) entra direto no app.'),
  },
  {
    name: 'Deno & Fastly',
    pkg: '@tupik/edge',
    entry: 'toEdgeHandler(app)',
    status: 'untested',
    note: l('Untested: the Fetch adapter exists, but no end-to-end run was made.', 'Não testado: o adaptador Fetch existe, mas nenhuma execução ponta a ponta foi feita.'),
  },
];

export interface PackageRow {
  name: string;
  role: Localized;
}

export const packageRows: readonly PackageRow[] = [
  { name: '@tupik/core', role: l('Router, access rules, data classes, error catalog, modules and app', 'Roteador, regras de acesso, classes de dado, catálogo de erros, módulos e app') },
  { name: '@tupik/schema', role: l('Standard Schema v1, RFC 9457 problems, Ajv/TypeBox/typia adapters', 'Standard Schema v1, problemas RFC 9457, adaptadores Ajv/TypeBox/typia') },
  { name: '@tupik/node', role: l('node:http driver, fast path and cluster workers', 'Driver node:http, fast path e workers de cluster') },
  { name: '@tupik/edge', role: l('Cloudflare Workers adapter (Fetch handler)', 'Adaptador Cloudflare Workers (handler Fetch)') },
  { name: '@tupik/bun', role: l('Bun.serve adapter with native routes', 'Adaptador Bun.serve com rotas nativas') },
  { name: '@tupik/hono', role: l('Mount a Tupik app inside Hono and migrate route by route', 'Monta um app Tupik dentro do Hono e migra rota a rota') },
  { name: '@tupik/client', role: l('Typed RPC client with typed error codes, SSE and WebSocket', 'Cliente RPC tipado com códigos de erro tipados, SSE e WebSocket') },
  { name: '@tupik/openapi', role: l('OpenAPI 3.1, contract check, tupik audit and tupik data-map', 'OpenAPI 3.1, checagem de contrato, tupik audit e tupik data-map') },
  { name: '@tupik/middleware', role: l('28 middlewares: session, csrf, tenant, rateLimit, jwt, webhookSignature, idempotency, tracing and more', '28 middlewares: session, csrf, tenant, rateLimit, jwt, webhookSignature, idempotency, tracing e outros') },
  { name: '@tupik/infra', role: l('Storage, JSON logger with redaction, trace helpers', 'Storage, logger JSON com redação, helpers de trace') },
  { name: '@tupik/env', role: l('Env vars, secrets and bindings validated at startup', 'Variáveis, segredos e bindings validados na subida') },
  { name: '@tupik/password', role: l('Argon2id in WebAssembly for Workers, Node.js and Bun', 'Argon2id em WebAssembly para Workers, Node.js e Bun') },
  { name: '@tupik/lint', role: l('tupik-lint: security lint of handlers on the Oxc parser', 'tupik-lint: lint de segurança dos handlers com o parser Oxc') },
  { name: '@tupik/mcp', role: l('MCP server from your routes, same access rules', 'Servidor MCP a partir das rotas, mesmas regras de acesso') },
  { name: '@tupik/testing', role: l('In-process tests, generated access tests and tupik fuzz', 'Testes sem socket, testes de acesso gerados e tupik fuzz') },
  { name: 'create-tupik', role: l('Project scaffolder with AGENTS.md and llms.txt', 'Gerador de projeto com AGENTS.md e llms.txt') },
];

export interface ComparisonRow {
  name: string;
  /** Onde o framework é melhor (honesto também para os outros). */
  strengths: Localized;
  security: Localized;
  pick: Localized;
}

/** Comparação qualitativa; os únicos números são os medidos acima (paridade com o Hono no Node). */
export const comparison: readonly ComparisonRow[] = [
  {
    name: 'Tupik',
    strengths: l(
      'Authorization, data classes and error codes are part of the route, checked by tsc, at startup and in CI. One contract feeds OpenAPI, the typed client and MCP tools.',
      'Autorização, classes de dado e códigos de erro fazem parte da rota, conferidos pelo tsc, na subida e no CI. Um contrato alimenta OpenAPI, cliente tipado e ferramentas MCP.',
    ),
    security: l('Access required on every route; owner 404; secret fields never leave; audit, fuzz and lint included.', 'Acesso obrigatório em toda rota; dono com 404; campo secret nunca sai; audit, fuzz e lint incluídos.'),
    pick: l(
      'Your API holds personal or health data and much of the code is written by AI. The trade-off: 1.0 is just released, with a small ecosystem and little time in production.',
      'Sua API guarda dado pessoal ou de saúde e boa parte do código é escrita por IA. Em troca: a 1.0 acabou de sair, com ecossistema pequeno e pouco tempo em produção.',
    ),
  },
  {
    name: 'Hono',
    strengths: l(
      'Runs on every JavaScript runtime, is small and mature, and has a large middleware ecosystem and community. On Node.js it matches Tupik in our parity run.',
      'Roda em todo runtime JavaScript, é pequeno e maduro, e tem um grande ecossistema de middlewares e comunidade. No Node.js empata com o Tupik na nossa medição de paridade.',
    ),
    security: l('Auth and validation are middleware you add to each route; nothing fails when you forget.', 'Login e validação são middlewares que você liga em cada rota; nada falha quando você esquece.'),
    pick: l('You want the most used multi-runtime router, many examples and third-party packages.', 'Você quer o roteador multi-runtime mais usado, com muitos exemplos e pacotes de terceiros.'),
  },
  {
    name: 'Elysia',
    strengths: l(
      'Built for Bun and faster there. End-to-end types with Eden and validation built in.',
      'Feito para o Bun e mais rápido nele. Tipos ponta a ponta com o Eden e validação embutida.',
    ),
    security: l('Guards and hooks are opt-in per route or group.', 'Guards e hooks são opcionais, por rota ou grupo.'),
    pick: l('You deploy on Bun and throughput is the first concern.', 'Você publica no Bun e vazão é a primeira preocupação.'),
  },
  {
    name: 'Fastify',
    strengths: l(
      'Years in production on Node.js, a large plugin system, JSON Schema validation and fast serialization, long-term support.',
      'Anos em produção no Node.js, um grande sistema de plugins, validação por JSON Schema e serialização rápida, suporte de longo prazo.',
    ),
    security: l('Auth comes from plugins and hooks you register; routes are open unless you add them.', 'Login vem de plugins e hooks que você registra; rotas ficam abertas se você não os ligar.'),
    pick: l('A Node.js only service that needs mature plugins and a proven track record.', 'Um serviço só Node.js que precisa de plugins maduros e histórico comprovado.'),
  },
];

export interface ContractStage {
  id: string;
  name: Localized;
  body: Localized;
}

/** Caminho de uma requisição; a ordem segue o motor em packages/core/src/app.ts. */
export const stages: readonly ContractStage[] = [
  {
    id: 'schema',
    name: l('Validate', 'Validar'),
    body: l(
      'body, query, params and headers are checked against the route schema. Invalid input is a 400 problem before any of your code runs.',
      'body, query, params e headers são conferidos pelo schema da rota. Entrada inválida vira um problema 400 antes de qualquer código seu rodar.',
    ),
  },
  {
    id: 'access',
    name: l('Authorize', 'Autorizar'),
    body: l(
      'authenticate finds the principal, then check and owner run: 401, 403 or 404 before the handler.',
      'authenticate acha o principal, depois rodam check e owner: 401, 403 ou 404 antes do handler.',
    ),
  },
  {
    id: 'handler',
    name: l('Handle', 'Tratar'),
    body: l(
      'The handler gets typed input and ctx.principal. Declared errors go out with ctx.fail(code).',
      'O handler recebe entrada tipada e ctx.principal. Erros declarados saem com ctx.fail(code).',
    ),
  },
  {
    id: 'response',
    name: l('Shape', 'Cortar'),
    body: l(
      'The response schema cuts undeclared fields and removes secret ones. The same schema types the client and OpenAPI.',
      'O schema de resposta corta campos não declarados e tira os secret. O mesmo schema tipa o cliente e o OpenAPI.',
    ),
  },
];

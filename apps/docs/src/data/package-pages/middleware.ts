import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { createApp, createModule } from '@tupik/core';
import { defineEnv, secret } from '@tupik/env';
import { cookies, cors, csrf, helmet, jwt, rateLimit, type JwtPayload } from '@tupik/middleware';

const env = defineEnv({ JWT_SECRET: secret({ minLength: 32 }), CSRF_SECRET: secret({ minLength: 32 }) }).parse();

const api = createModule('/api')
  .use(cors({ origin: ['https://app.example.com'], credentials: true })) // never '*' with credentials
  .use(rateLimit({ windowMs: 60_000, limit: 60, trust: 'cloudflare' }))
  .get('/ping', { access: 'public', handler: () => ({ pong: true }) })
  .use(jwt({ secret: env.JWT_SECRET, audience: 'api' })) // 32+ byte secret, exp required
  .get('/me', { access: 'authenticated', handler: (ctx) => ({ id: ctx.principal.id }) });

const app = createApp({
  authenticate: (ctx) => {
    const payload = ctx.rawStore.get('jwt') as JwtPayload | undefined; // set by jwt()
    return typeof payload?.sub === 'string' ? { id: payload.sub } : null;
  },
})
  .use(helmet())
  .use(cookies())
  .use(csrf({ secret: env.CSRF_SECRET, origins: ['https://app.example.com'] }))
  .register(api);`;

export const middleware: PackageLanding = {
  slug: 'middleware',
  name: '@tupik/middleware',
  icon: 'shield',
  tagline: l('29 universal middlewares, from CORS and JWT to sessions, tenants and webhooks.', '29 middlewares universais, de CORS e JWT a sessões, tenants e webhooks.'),
  title: l('The SaaS plumbing, ', 'O encanamento do SaaS, '),
  accent: l('secure by default.', 'seguro por padrão.'),
  lead: l(
    'CORS, rate limit, JWT, CSRF, sessions, tenants, idempotency, webhook signatures and more. Web Standards only, so the same middleware runs on Node.js, Bun and Cloudflare Workers.',
    'CORS, limite de taxa, JWT, CSRF, sessões, tenants, idempotência, assinatura de webhook e mais. Só Web Standards, então o mesmo middleware roda em Node.js, Bun e Cloudflare Workers.',
  ),
  description: l(
    'Official Tupik middlewares: cors, rateLimit, jwt, csrf, helmet, session, tenant, idempotency, webhookSignature, apiKey, audit and more, on WebCrypto with safe defaults.',
    'Middlewares oficiais do Tupik: cors, rateLimit, jwt, csrf, helmet, session, tenant, idempotency, webhookSignature, apiKey, audit e mais, sobre WebCrypto com padrões seguros.',
  ),
  install: 'npm i @tupik/middleware',
  docs: { label: l('Read the middleware docs', 'Ler a documentação'), href: '/docs/middleware/' },
  facts: [
    { value: l('29', '29'), label: l('middlewares in one package', 'middlewares num pacote só') },
    { value: l('1', '1'), label: l('dependency: @tupik/core', 'dependência: @tupik/core') },
    { value: l('0', '0'), label: l('node:* imports', 'imports de node:*') },
    { value: l('32 bytes', '32 bytes'), label: l('minimum secret for jwt and csrf', 'segredo mínimo para jwt e csrf') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this set', 'Por que este conjunto'),
      title: l('Safe defaults, explicit choices', 'Padrões seguros, escolhas explícitas'),
      lead: l('Each middleware refuses the risky setting instead of quietly accepting it.', 'Cada middleware recusa a configuração arriscada em vez de aceitar em silêncio.'),
    },
    items: [
      {
        id: 'defaults',
        icon: 'shield-check',
        wide: true,
        title: l('Secure by default', 'Seguro por padrão'),
        text: l(
          '`rateLimit` needs `trust` or a `keyGenerator`. `jwt` requires `exp`. `cors` throws on `*` with credentials, and `serializeCookie` emits `Secure; HttpOnly; SameSite=Lax`.',
          '`rateLimit` exige `trust` ou um `keyGenerator`. `jwt` exige `exp`. `cors` lança um erro com `*` e credenciais, e `serializeCookie` emite `Secure; HttpOnly; SameSite=Lax`.',
        ),
      },
      {
        id: 'session',
        icon: 'key',
        title: l('Sessions done right', 'Sessões bem feitas'),
        text: l('`session` sets a `__Host-` cookie with 32 random bytes. The store only sees its SHA-256, with sliding and absolute expiry.', 'O `session` cria um cookie `__Host-` com 32 bytes aleatórios. O store só vê o SHA-256, com expiração deslizante e absoluta.'),
      },
      {
        id: 'tenant',
        icon: 'building',
        title: l('Tenants with a check', 'Tenants com checagem'),
        text: l('`tenant` reads the workspace from a header, subdomain or function, and `verify` is mandatory.', 'O `tenant` lê o workspace de um header, subdomínio ou função, e o `verify` é obrigatório.'),
      },
      {
        id: 'webhook',
        icon: 'send',
        title: l('Webhooks verified', 'Webhooks verificados'),
        text: l('`webhookSignature` checks HMAC in constant time, with a timestamp window. It deduplicates deliveries: a repeat during the first attempt gets 503 with Retry-After. It also ships presets for GitHub, Stripe and Asaas.', 'O `webhookSignature` confere o HMAC em tempo constante, com janela de tempo. Ele deduplica as entregas: uma repetição durante a primeira tentativa recebe 503 com Retry-After. Também traz presets para GitHub, Stripe e Asaas.'),
      },
      {
        id: 'idempotency',
        icon: 'repeat',
        title: l('Idempotent writes', 'Escritas idempotentes'),
        text: l('`idempotency` replays the response for a repeated `Idempotency-Key`: 422 on a different body, 409 while it still runs. Keys are per principal; without one, all callers share them.', 'O `idempotency` devolve a mesma resposta para um `Idempotency-Key` repetido: 422 se o corpo for diferente, 409 enquanto a requisição ainda roda. As chaves são separadas por principal. Sem principal, todos os chamadores compartilham as mesmas chaves.'),
      },
      {
        id: 'workers',
        icon: 'cloud',
        title: l('Cloudflare stores built in', 'Stores da Cloudflare inclusos'),
        text: l('Sessions and dedup on D1 or KV, rate limit on a Durable Object or the Rate Limiting binding, all duck-typed with no `cloudflare:workers` import.', 'Sessão e deduplicação em D1 ou KV, limite de taxa em Durable Object ou no binding de Rate Limiting, tudo por duck typing, sem importar `cloudflare:workers`.'),
      },
      {
        id: 'privacy',
        icon: 'eye-off',
        wide: true,
        title: l('Logs that keep secrets out', 'Logs que deixam segredos de fora'),
        text: l(
          '`audit` never records the body and masks the IP. `tracing` never sends query, body or headers. `errorReporter` redacts data before it sends.',
          'O `audit` nunca grava o corpo e mascara o IP. O `tracing` nunca envia query, corpo ou headers. O `errorReporter` oculta dados sensíveis antes de enviar.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Stack them on a module or the app', 'Encadeie no módulo ou no app'),
      lead: l('A middleware covers the routes declared after it, so public and private routes live in one module.', 'Um middleware cobre as rotas declaradas depois dele, então rotas públicas e privadas convivem no mesmo módulo.'),
    },
    points: [
      l('Each middleware is its own module with `sideEffects: false`: bundlers keep only what you import.', 'Cada middleware é um módulo próprio com `sideEffects: false`: o bundler mantém só o que você importa.'),
      l('Numeric options are checked at creation: `NaN` or a value out of range throws, naming the option.', 'Opções numéricas são conferidas na criação: `NaN` ou um valor fora da faixa lança um erro que cita o nome da opção.'),
      l('New middlewares answer errors as RFC 9457 problem details with a `code`.', 'Os middlewares mais novos respondem a erros com problem details da RFC 9457 e um `code`.'),
    ],
    code: usage,
    label: 'app.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('How the usual options compare', 'Como as opções comuns se comparam'),
    },
    columns: ['@tupik/middleware', 'Node-only middleware', 'Hand-written per project'],
    rows: [
      { feature: l('Runs on Workers, Bun and Node.js', 'Roda em Workers, Bun e Node.js'), cells: [true, false, l('if written for it', 'se for escrito para isso')] },
      { feature: l('Refuses unsafe settings', 'Recusa configuração insegura'), cells: [true, l('varies', 'depende'), l('varies', 'depende')] },
      { feature: l('Shared D1, KV and Durable Object stores', 'Stores compartilhados em D1, KV e Durable Object'), cells: [true, false, l('by hand', 'à mão')] },
      { feature: l('One version for the whole set', 'Uma versão para o conjunto todo'), cells: [true, false, true] },
    ],
  },
  cta: {
    title: l('Skip the plumbing', 'Pule o encanamento'),
    lead: l('Install it, add helmet and cors, then pick what your product needs.', 'Instale, coloque helmet e cors e escolha o que o seu produto precisa.'),
  },
};

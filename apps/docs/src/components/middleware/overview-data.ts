import { middlewareGuides } from '@site-data/middleware-guides';
import { l } from '@site-data/i18n';

export const installCommand = 'pnpm add @tupik/middleware';

export const contract = `// @tupik/core
type MiddlewareHandler<TDeps extends Record<string, unknown>> = (
  ctx: TupikContext<TDeps, Record<string, unknown>>,
  next: () => Promise<Response | void>,
) => Promise<Response | void>;

createModule('/api').use(middleware); // «module scope: routes declared AFTER .use()|escopo do módulo: rotas declaradas DEPOIS do .use()»
app.use(middleware);                  // «app scope: every route, before module middleware|escopo do app: todas as rotas, antes dos middlewares do módulo»`;

export const full = `import { createApp, createModule } from '@tupik/core';
import { compress, cookies, cors, csrf, helmet, jwt, logger, rateLimit, requestId, timing } from '@tupik/middleware';

// «the verified JWT claims are the principal|as claims do JWT verificado são o principal»
const app = createApp({ authenticate: (ctx) => ctx.rawStore.get('jwt.claims') ?? null });
app.use(requestId()); // «one id per request, echoed in x-request-id|um id por requisição, ecoado em x-request-id»
app.use(logger());     // «one JSON line per request|uma linha JSON por requisição»
app.use(helmet());     // «security headers on every route|headers de segurança em todas as rotas»
app.use(cookies());    // «parse cookies into ctx.rawStore.get('cookies')|lê cookies para ctx.rawStore.get('cookies')»
app.use(timing()); // «one Server-Timing entry per response|uma entrada Server-Timing por resposta»
app.use(csrf({ secret: 'change-me', origins: ['https://app.example.com'] })); // «signed double-submit on unsafe routes|double-submit assinado em rotas inseguras»

const api = createModule('/api')
  .use(cors({ origin: ['https://app.example.com'], credentials: true, maxAge: 600 }))
  .use(rateLimit({ windowMs: 60_000, limit: 100, trust: 'cloudflare' })) // «explicit client IP source|origem explícita do IP do cliente»
  .use(compress())
  // «module-level cors: preflights need a matched OPTIONS route|cors no módulo: preflights precisam de uma rota OPTIONS casada»
  .options('/*path', { access: 'public', handler: () => undefined })
  .get('/health', { access: 'public', handler: (ctx) => ({ ok: true, cookies: ctx.rawStore.get('cookies') }) });

const admin = createModule('/admin')
  .use(jwt({ secret: env.JWT_SECRET, audience: 'admin', clockToleranceSec: 5 })) // «secret ≥ 32 bytes, exp required|segredo ≥ 32 bytes, exp obrigatório»
  // «jwt verifies the token; access decides who may call the route|o jwt confere o token; o access decide quem chama a rota»
  .get('/me', { access: 'authenticated', handler: (ctx) => ({ claims: ctx.rawStore.get('jwt.claims') }) });

app.register(api).register(admin);`;

interface CatalogRow {
  readonly name: string;
  readonly slug: string;
  readonly status: string;
  readonly en: string;
  readonly pt: string;
}

export const rows: readonly CatalogRow[] = [
  {
    name: 'cors',
    slug: 'cors',
    status: 'shipped',
    en: 'Allow origins, answer preflights and expose headers.',
    pt: 'Permite origens, responde preflights e expõe headers.',
  },
  {
    name: 'rateLimit',
    slug: 'rate-limit',
    status: 'shipped',
    en: 'Fixed-window limits per key with ratelimit headers.',
    pt: 'Limites de janela fixa por chave com headers ratelimit.',
  },
  {
    name: 'jwt',
    slug: 'jwt',
    status: 'shipped',
    en: 'Verify Bearer tokens and store claims in the context.',
    pt: 'Verifica tokens Bearer e guarda as claims no contexto.',
  },
  {
    name: 'logger',
    slug: 'logger',
    status: 'shipped',
    en: 'One JSON log line per request, after the pipeline settles.',
    pt: 'Uma linha de log JSON por requisição, depois que o pipeline termina.',
  },
  {
    name: 'compress',
    slug: 'compress',
    status: 'shipped',
    en: 'gzip or deflate negotiation with CompressionStream.',
    pt: 'Negociação gzip ou deflate com CompressionStream.',
  },
  {
    name: 'helmet',
    slug: 'helmet',
    status: 'shipped',
    en: 'Security headers that never overwrite values you set.',
    pt: 'Headers de segurança que não sobrescrevem valores definidos por você.',
  },
  {
    name: 'requestId',
    slug: 'request-id',
    status: 'shipped',
    en: 'Propagate a request id through the response header and ctx.rawStore.',
    pt: 'Propaga um id de requisição pelo header de resposta e ctx.rawStore.',
  },
  {
    name: 'cookies',
    slug: 'cookies',
    status: 'shipped',
    en: 'Parse the cookie header and serialize Set-Cookie values.',
    pt: 'Lê o header cookie e serializa valores Set-Cookie.',
  },
  {
    name: 'timing',
    slug: 'timing',
    status: 'shipped',
    en: 'Server-Timing entries for handlers and middleware.',
    pt: 'Entradas Server-Timing para handlers e middlewares.',
  },
  {
    name: 'csrf',
    slug: 'csrf',
    status: 'shipped',
    en: 'Signed double-submit tokens and origin checks for unsafe routes.',
    pt: 'Tokens double-submit assinados e checagem de origem em rotas inseguras.',
  },
  ...middlewareGuides.map((guide) => ({
    name: guide.name,
    slug: guide.slug,
    status: 'shipped',
    en: guide.summary.en,
    pt: guide.summary.pt,
  })),
];

export const count = rows.length;
const saasNames = middlewareGuides.map((guide) => guide.name).join(', ');

export const lead = l(
  `@tupik/middleware is the official middleware package built only on Web APIs (Headers, Response, crypto.subtle, CompressionStream, WebCrypto). ${count} middlewares ship today: cors, rateLimit, jwt, logger, compress, helmet, requestId, cookies, timing and csrf, plus the SaaS set: ${saasNames}.`,
  `@tupik/middleware é o pacote oficial de middlewares feito só com Web APIs (Headers, Response, crypto.subtle, CompressionStream, WebCrypto). ${count} middlewares estão disponíveis hoje: cors, rateLimit, jwt, logger, compress, helmet, requestId, cookies, timing e csrf, mais o conjunto de SaaS: ${saasNames}.`,
);

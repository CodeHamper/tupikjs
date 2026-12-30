import { l, type Localized } from './i18n';

/** One option row of a guide's API table. */
export interface GuideOption {
  name: string;
  type: string;
  doc: Localized;
}

/**
 * A middleware guide rendered by the middleware docs routes. Text
 * fields may hold inline HTML (`<code>`); `example` accepts «en|pt» comments.
 */
export interface MiddlewareGuide {
  /** Export name, as written in code. */
  name: string;
  slug: string;
  title: Localized;
  /** Sidebar and index description. */
  description: Localized;
  /** One line for the overview table. */
  summary: Localized;
  lead: Localized;
  signature: string;
  what: Localized;
  order: Localized;
  example: string;
  options: readonly GuideOption[];
  /** `interface X { ... }` line under the table. */
  shape: string;
  errors: readonly Localized[];
  whenNot: Localized;
}

const opt = (name: string, type: string, en: string, pt: string): GuideOption => ({ name, type, doc: l(en, pt) });

/** Guides of the Fase 1 SaaS middlewares, in sidebar order (after csrf). */
export const middlewareGuides: readonly MiddlewareGuide[] = [
  {
    name: 'session',
    slug: 'session',
    title: l('Sessions', 'Sessões'),
    description: l(
      'Server-side sessions behind an opaque __Host- cookie, with D1, KV, PostgreSQL, Redis or memory stores, rotation and revocation.',
      'Sessões no servidor atrás de um cookie __Host- opaco, com stores D1, KV, PostgreSQL, Redis ou memória, rotação e revogação.',
    ),
    summary: l('Opaque session cookie, pluggable store, rotation and revocation.', 'Cookie de sessão opaco, store plugável, rotação e revogação.'),
    lead: l(
      'Keep login state on the server: the browser only holds a random id, and every session can be rotated or revoked.',
      'Guarde o login no servidor: o navegador só tem um id aleatório, e toda sessão pode ser rotacionada ou revogada.',
    ),
    signature: 'session<TData>(options: SessionOptions): SessionMiddleware<TData>',
    what: l(
      'The id is 32 bytes from <code>crypto.getRandomValues</code> in a <code>__Host-tupik_session</code> cookie (Secure, HttpOnly, SameSite=Lax). Stores only see <code>sha256(id)</code>. <code>sessions.get(ctx)</code> returns a typed handle with <code>create()</code> (always a new id, so no fixation), <code>update()</code>, <code>rotate()</code>, <code>destroy()</code> and <code>revokeAll()</code>; <code>sessions.revokeUser(userId)</code> ends every session of a user. Expiry slides with use (<code>idleTimeoutMs</code>) and never passes <code>absoluteTimeoutMs</code>.',
      'O id tem 32 bytes, gerados por <code>crypto.getRandomValues</code>, e vai em um cookie <code>__Host-tupik_session</code> (Secure, HttpOnly, SameSite=Lax). Os stores só veem <code>sha256(id)</code>. <code>sessions.get(ctx)</code> devolve um handle tipado com <code>create()</code> (sempre um id novo, sem fixação), <code>update()</code>, <code>rotate()</code>, <code>destroy()</code> e <code>revokeAll()</code>; <code>sessions.revokeUser(userId)</code> encerra todas as sessões de um usuário. A expiração desliza com o uso (<code>idleTimeoutMs</code>) e nunca passa de <code>absoluteTimeoutMs</code>.',
    ),
    order: l(
      'Register it before anything that reads the session, and before <code>csrf</code>: <code>csrf({ secret, session: sessions })</code> binds CSRF tokens to the session id with no glue code. Pick <code>D1SessionStore</code> when revocation must be immediate; <code>KVSessionStore</code> is eventually consistent.',
      'Registre antes de qualquer middleware que leia a sessão, e antes do <code>csrf</code>: <code>csrf({ secret, session: sessions })</code> liga os tokens CSRF ao id da sessão sem nenhum código extra. Use <code>D1SessionStore</code> quando a revogação precisa ser imediata; o <code>KVSessionStore</code> tem consistência eventual.',
    ),
    example: `import { createApp, createModule } from '@tupik/core';
import { csrf, D1SessionStore, session } from '@tupik/middleware';

// «run D1SessionStore.schema() once as a migration|rode D1SessionStore.schema() uma vez como migration»
const sessions = session<{ userId: string; role: 'admin' | 'member' }>({
  store: new D1SessionStore({ database: (env) => (env as Env).DB }),
});

// «the session data is the principal that access checks|os dados da sessão são o principal que o access confere»
const app = createApp({ authenticate: (ctx) => sessions.get(ctx).data ?? null })
  .use(sessions)
  .use(csrf({ secret: env.CSRF_SECRET, origins: ['https://app.example.com'], session: sessions }));

app.register(
  createModule('/auth')
    .post('/login', {
      access: 'public',
      handler: async (ctx) => {
        // «after checking the password|depois de conferir a senha»
        await sessions.get(ctx).create({ userId: 'u1', role: 'member' }, { userId: 'u1' });
        return { ok: true };
      },
    })
    .post('/logout-everywhere', {
      access: 'authenticated',
      handler: async (ctx) => ({ revoked: await sessions.get(ctx).revokeAll() }),
    }),
);`,
    options: [
      opt('store', 'SessionStore', 'Required. MemorySessionStore, D1SessionStore, KVSessionStore, PgSessionStore of @tupik/postgres, RedisSessionStore of @tupik/redis or your own (get, set, delete, deleteByUser).', 'Obrigatório. MemorySessionStore, D1SessionStore, KVSessionStore, PgSessionStore do @tupik/postgres, RedisSessionStore do @tupik/redis ou o seu (get, set, delete, deleteByUser).'),
      opt('idleTimeoutMs', 'number', '30 minutes. Sliding expiry, renewed on use.', '30 minutos. Expiração deslizante, renovada no uso.'),
      opt('absoluteTimeoutMs', 'number', '7 days. Hard limit from create(); also the cookie Max-Age.', '7 dias. Limite rígido desde o create(); também o Max-Age do cookie.'),
      opt('touchIntervalMs', 'number', 'min(60 s, idle / 10). Minimum gain before the sliding expiry is written again.', 'min(60 s, idle / 10). Ganho mínimo na expiração antes de regravá-la.'),
      opt('cookie', '{ name?, secure?, sameSite?, domain?, path? }', '__Host-tupik_session, Secure, SameSite=Lax. A domain needs a name without __Host-.', '__Host-tupik_session, Secure, SameSite=Lax. Um domain exige nome sem __Host-.'),
    ],
    shape: 'interface SessionOptions { store; idleTimeoutMs?; absoluteTimeoutMs?; touchIntervalMs?; cookie?; now? }',
    errors: [
      l('A missing store, a non-positive timeout or absolute &lt; idle throws at creation, and so does an invalid cookie name or prefix rule.', 'Sem store, timeout não positivo ou absoluto &lt; idle faz a criação lançar um erro, assim como um nome de cookie ou uma regra de prefixo inválidos.'),
      l('An unknown, expired or malformed cookie is cleared with <code>Max-Age=0</code>; the request goes on without a session.', 'Um cookie desconhecido, expirado ou malformado é limpo com <code>Max-Age=0</code>; a requisição segue sem sessão.'),
      l('<code>update()</code> and <code>rotate()</code> throw without an active session; <code>sessions.get(ctx)</code> throws when the middleware did not run.', '<code>update()</code> e <code>rotate()</code> lançam sem sessão ativa; <code>sessions.get(ctx)</code> lança quando o middleware não rodou.'),
      l('<code>destroy()</code> also ends the session when another request rotated it meanwhile. It finds the new id through the user, so pass <code>userId</code> to <code>create()</code>: without it, only the old id ends.', '<code>destroy()</code> também encerra a sessão quando outra requisição a rotacionou nesse meio-tempo. Ele acha o id novo pelo usuário, então passe <code>userId</code> ao <code>create()</code>: sem ele, só o id antigo é encerrado.'),
      l('KV keeps entries at least 60 s and propagates deletes slowly: revocation can take about a minute to reach every location.', 'O KV guarda entradas por pelo menos 60 s e propaga exclusões devagar: a revogação pode levar cerca de um minuto para chegar a todos os locais.'),
    ],
    whenNot: l(
      'For stateless APIs called by other services, prefer <code>apiKey</code> or <code>jwt</code>. This middleware is not authorization: it only says who is logged in.',
      'Para APIs sem estado chamadas por outros serviços, prefira <code>apiKey</code> ou <code>jwt</code>. Este middleware não é autorização: ele só diz quem está autenticado.',
    ),
  },
  {
    name: 'tenant',
    slug: 'tenant',
    title: l('Tenant', 'Tenant (workspace)'),
    description: l(
      'Resolve the workspace from a header, a subdomain or a function, always checked by a mandatory verify().',
      'Resolva o workspace por header, subdomínio ou função, e sempre confira com um verify() obrigatório.',
    ),
    summary: l('Workspace from header or subdomain, verified before the handler.', 'Workspace por header ou subdomínio, verificado antes do handler.'),
    lead: l(
      'Know which workspace a request belongs to, without ever trusting the raw x-workspace-id header.',
      'Saiba a qual workspace a requisição pertence, sem nunca confiar no header x-workspace-id cru.',
    ),
    signature: 'tenant<TTenant>(options: TenantOptions<TTenant>): TenantMiddleware<TTenant>',
    what: l(
      'It reads the id from <code>x-workspace-id</code> (<code>from: \'header\'</code>), from the label before <code>baseDomain</code> (<code>from: \'subdomain\'</code>) or from your function, checks the format and calls <code>verify(ctx, tenantId)</code>. Whatever <code>verify</code> returns is the tenant: <code>tenants.get(ctx)</code> gives it back typed, and <code>getTenantId(ctx)</code> gives the id (used by <code>audit</code>).',
      'Ele lê o id de <code>x-workspace-id</code> (<code>from: \'header\'</code>), do rótulo que vem antes de <code>baseDomain</code> (<code>from: \'subdomain\'</code>) ou da sua função, confere o formato e chama <code>verify(ctx, tenantId)</code>. O que o <code>verify</code> devolve é o tenant: <code>tenants.get(ctx)</code> devolve tipado, e <code>getTenantId(ctx)</code> devolve o id (usado pelo <code>audit</code>).',
    ),
    order: l(
      'Register it after the middleware that prepares authentication (session, jwt or apiKey). <code>verify</code> runs before <code>access</code>, so it reads the caller with <code>await ctx.getPrincipal()</code>: that runs the app\'s <code>authenticate</code> once per request, and <code>access</code> reuses the result.',
      'Registre depois do middleware que prepara a autenticação (session, jwt ou apiKey). O <code>verify</code> roda antes do <code>access</code>, então lê quem chama com <code>await ctx.getPrincipal()</code>. Isso executa o <code>authenticate</code> do app uma vez por requisição, e o <code>access</code> reaproveita o resultado.',
    ),
    example: `import { createModule } from '@tupik/core';
import { tenant } from '@tupik/middleware';

const workspaces = tenant({
  from: 'header', // «x-workspace-id|x-workspace-id»
  verify: async (ctx, workspaceId) => {
    const user = await ctx.getPrincipal(); // «authenticate, once per request|authenticate, uma vez por requisição»
    // «undefined → 403 TENANT_FORBIDDEN|undefined → 403 TENANT_FORBIDDEN»
    return user === null ? undefined : findMembership(user.id, workspaceId);
  },
});

const api = createModule('/api')
  .use(workspaces)
  .get('/projects', { access: 'authenticated', handler: (ctx) => listProjects(workspaces.get(ctx)) });`,
    options: [
      opt('from', "'header' | 'subdomain' | (ctx) => string | undefined", 'Required. Where the id comes from.', 'Obrigatório. De onde o id é lido.'),
      opt('verify', '(ctx, tenantId) => Awaitable<TTenant | false | null | undefined>', 'Required: without it the factory throws. A falsy result answers 403. May be async and read ctx.getPrincipal().', 'Obrigatório: sem ele a factory lança um erro. Um resultado falso responde 403. Pode ser async e ler ctx.getPrincipal().'),
      opt('header', 'string', "x-workspace-id (with from: 'header').", "x-workspace-id (com from: 'header')."),
      opt('baseDomain', 'string', "Required with from: 'subdomain'. acme.app.example.com → acme; deeper labels are rejected.", "Obrigatório com from: 'subdomain'. acme.app.example.com → acme; rótulos mais profundos são recusados."),
      opt('required', 'boolean', 'true. false lets requests without an id through (get returns undefined).', 'true. false deixa passar requisições sem id (get devolve undefined).'),
      opt('pattern', 'RegExp', '/^[A-Za-z0-9_-]{1,128}$/.', '/^[A-Za-z0-9_-]{1,128}$/.'),
    ],
    shape: 'type TenantOptions<TTenant> = { verify; required?; pattern? } & ({ from: "header"; header? } | { from: "subdomain"; baseDomain } | { from: fn })',
    errors: [
      l('No id: <code>400 TENANT_REQUIRED</code>. Bad format: <code>400 TENANT_INVALID</code>. <code>verify</code> refused: <code>403 TENANT_FORBIDDEN</code>. All RFC 9457.', 'Sem id: <code>400 TENANT_REQUIRED</code>. Formato inválido: <code>400 TENANT_INVALID</code>. Se o <code>verify</code> recusar: <code>403 TENANT_FORBIDDEN</code>. Todos seguem a RFC 9457.'),
      l('Missing <code>verify</code>, or <code>subdomain</code> without <code>baseDomain</code>, throws at creation.', '<code>verify</code> ausente, ou <code>subdomain</code> sem <code>baseDomain</code>, faz a criação lançar um erro.'),
      l('An error thrown by <code>verify</code> reaches the engine (500); it is never treated as allowed.', 'Um erro lançado pelo <code>verify</code> chega ao engine (500); nunca é tratado como permitido.'),
    ],
    whenNot: l(
      'It checks that the caller may enter the workspace, not that each record belongs to it: keep filtering queries by tenant id (row-level ownership is the route access policy in the core).',
      'Ele confere se quem chama pode entrar no workspace, não se cada registro pertence a ele: continue filtrando as consultas pelo id do tenant (a posse de cada registro é definida pela política de acesso da rota no core).',
    ),
  },
  {
    name: 'clientIp',
    slug: 'client-ip',
    title: l('Client IP', 'IP do cliente'),
    description: l(
      'Resolve the client IP once, under an explicit trust model, for logger, audit, rateLimit and ipAllow.',
      'Resolva o IP do cliente uma vez, com um modelo de confiança explícito, para logger, audit, rateLimit e ipAllow.',
    ),
    summary: l('One trusted client IP for the whole pipeline.', 'Um IP de cliente confiável para todo o pipeline.'),
    lead: l(
      'Decide once where the client IP comes from, so every middleware agrees on the same value.',
      'Decida uma vez de onde vem o IP do cliente, para todos os middlewares usarem o mesmo valor.',
    ),
    signature: 'clientIp(options: ClientIpOptions): MiddlewareHandler',
    what: l(
      "It applies <code>resolveClientIp</code>, the same rule as <code>rateLimit</code>: <code>trust: 'cloudflare'</code> reads only <code>cf-connecting-ip</code>; <code>trust: 'proxy'</code> reads <code>x-forwarded-for</code> from the right, skipping your own <code>trustedHops</code>. <code>getClientIp(ctx)</code> returns the value (or <code>undefined</code>); <code>logger</code> adds it masked, <code>audit</code> and <code>captcha</code> use it, and <code>rateLimit({ keyGenerator: getClientIp })</code> counts by it.",
      "Ele aplica o <code>resolveClientIp</code>, a mesma regra do <code>rateLimit</code>: <code>trust: 'cloudflare'</code> lê só <code>cf-connecting-ip</code>; <code>trust: 'proxy'</code> lê <code>x-forwarded-for</code> pela direita, pulando os seus <code>trustedHops</code>. <code>getClientIp(ctx)</code> devolve o valor (ou <code>undefined</code>); o <code>logger</code> o inclui mascarado, <code>audit</code> e <code>captcha</code> o usam, e <code>rateLimit({ keyGenerator: getClientIp })</code> conta por ele.",
    ),
    order: l('Register it first, with <code>app.use</code>, so every later middleware sees the IP.', 'Registre primeiro, com <code>app.use</code>, para todos os middlewares seguintes verem o IP.'),
    example: `import { createApp } from '@tupik/core';
import { clientIp, getClientIp, logger, rateLimit } from '@tupik/middleware';

const app = createApp()
  .use(logger()) // «logs ip masked (/24, /48)|loga o ip mascarado (/24, /48)»
  .use(clientIp({ trust: 'cloudflare' }))
  .use(rateLimit({ windowMs: 60_000, limit: 100, keyGenerator: getClientIp }));`,
    options: [
      opt('trust', "'cloudflare' | 'proxy'", 'Required. Which layer sets the IP header.', 'Obrigatório. Qual camada define o header de IP.'),
      opt('trustedHops', 'number', "1, only with trust: 'proxy'. The exact number of proxies you control, on every path to the app.", "1, só com trust: 'proxy'. O número exato de proxies que você controla, em todo caminho até o app."),
    ],
    shape: "interface ClientIpOptions { trust: 'cloudflare' | 'proxy'; trustedHops? }",
    errors: [
      l('A missing or unknown <code>trust</code>, or <code>trustedHops</code> that is not an integer ≥ 1 with <code>proxy</code>, throws at creation.', 'Um <code>trust</code> ausente ou desconhecido, ou um <code>trustedHops</code> que não seja inteiro ≥ 1 com <code>proxy</code>, faz a criação lançar um erro.'),
      l(
        'No trusted header, fewer <code>x-forwarded-for</code> entries than <code>trustedHops</code>, or an entry that is not an IP address: <code>getClientIp(ctx)</code> is <code>undefined</code>. It never falls back to another entry or header. A port or an IPv6 zone after the address is dropped, and an IPv4-mapped address gives its IPv4.',
        'Sem header confiável, com menos entradas em <code>x-forwarded-for</code> do que <code>trustedHops</code>, ou com uma entrada que não é um endereço IP: <code>getClientIp(ctx)</code> é <code>undefined</code>. Nunca cai para outra entrada nem outro header. Uma porta ou zona IPv6 depois do endereço é descartada, e um endereço IPv4 mapeado em IPv6 vira o IPv4.',
      ),
    ],
    whenNot: l(
      "If the app is reachable without your proxy or Cloudflare, any client can forge these headers: lock the origin first. The IP is personal data; it never identifies a user alone.",
      'Se o app for alcançável sem o seu proxy ou a Cloudflare, qualquer cliente pode forjar esses headers: proteja a origem antes. O IP é dado pessoal; nunca identifica um usuário sozinho.',
    ),
  },
  {
    name: 'bodyLimit',
    slug: 'body-limit',
    title: l('Body limit', 'Limite de corpo'),
    description: l('Reject request bodies over a byte limit with 413, the same way on Node, Bun and Workers.', 'Recuse corpos acima de um limite de bytes com 413, do mesmo jeito em Node, Bun e Workers.'),
    summary: l('413 for bodies over a per-route byte limit.', '413 para corpos acima de um limite de bytes por rota.'),
    lead: l('Set a smaller body limit per route, counting the bytes that really arrive.', 'Defina um limite de corpo menor por rota, contando os bytes que realmente chegam.'),
    signature: 'bodyLimit(options: BodyLimitOptions): MiddlewareHandler',
    what: l(
      'It rejects by <code>content-length</code> first, then counts streamed bytes on a clone, so a missing or lying length cannot bypass it. The handler still reads <code>ctx.req</code>, and <code>getRawBody(ctx)</code> returns the bytes already read.',
      'Ele recusa primeiro pelo <code>content-length</code>, depois conta os bytes transmitidos em um clone, então um tamanho ausente ou falso não escapa. O handler continua lendo <code>ctx.req</code>, e <code>getRawBody(ctx)</code> devolve os bytes já lidos.',
    ),
    order: l(
      'The engine already applies <code>createApp({ bodyLimit })</code> (1 MiB), or the <code>bodyLimit</code> of the route, to JSON bodies before middleware; use this one for a limit on a whole module and for non-JSON bodies (uploads, form data, raw text).',
      'O engine já aplica <code>createApp({ bodyLimit })</code> (1 MiB), ou o <code>bodyLimit</code> da rota, a corpos JSON antes dos middlewares; use este para um limite no módulo inteiro e para corpos não JSON (uploads, formulários, texto cru).',
    ),
    example: `import { createModule } from '@tupik/core';
import { bodyLimit, getRawBody } from '@tupik/middleware';

const uploads = createModule('/upload')
  .use(bodyLimit({ maxBytes: 64 * 1024 })) // «413 PAYLOAD_TOO_LARGE above 64 KiB|413 PAYLOAD_TOO_LARGE acima de 64 KiB»
  .post('/avatar', { access: 'authenticated', handler: (ctx) => ({ size: getRawBody(ctx)?.byteLength }) });`,
    options: [opt('maxBytes', 'number', 'Required. Largest accepted body in bytes (integer ≥ 0).', 'Obrigatório. Maior corpo aceito em bytes (inteiro ≥ 0).')],
    shape: 'interface BodyLimitOptions { maxBytes: number }',
    errors: [
      l('Over the limit: <code>413 PAYLOAD_TOO_LARGE</code> (RFC 9457) and the handler is not called.', 'Acima do limite: <code>413 PAYLOAD_TOO_LARGE</code> (RFC 9457) e o handler não é chamado.'),
      l('A negative or non-integer <code>maxBytes</code> throws at creation.', 'Um <code>maxBytes</code> negativo ou não inteiro faz a criação lançar um erro.'),
      l('Accepted bodies are buffered in memory (up to <code>maxBytes</code>) so the handler can read them again.', 'Corpos aceitos ficam em memória (até <code>maxBytes</code>) para o handler ler de novo.'),
    ],
    whenNot: l('For large uploads, stream straight to storage (R2, S3) with your own byte counting instead of buffering here.', 'Para uploads grandes, transmita direto para o storage (R2, S3) com a sua contagem de bytes em vez de bufferizar aqui.'),
  },
  {
    name: 'timeout',
    slug: 'timeout',
    title: l('Timeout', 'Timeout'),
    description: l('Answer 503 (or 408) when a route takes too long and abort the work through an AbortSignal.', 'Responda 503 (ou 408) quando a rota demorar demais e aborte o trabalho com um AbortSignal.'),
    summary: l('Time budget per route with an AbortSignal for the handler.', 'Orçamento de tempo por rota com AbortSignal para o handler.'),
    lead: l('Give each route a time budget and stop the work it started when the budget runs out.', 'Dê a cada rota um orçamento de tempo e pare o trabalho iniciado quando o orçamento acabar.'),
    signature: 'timeout(options: TimeoutOptions): MiddlewareHandler',
    what: l(
      'It races the downstream pipeline against <code>setTimeout</code>. On expiry it answers <code>503 TIMEOUT</code> (or <code>408 REQUEST_TIMEOUT</code>) as RFC 9457 and aborts the signal from <code>getSignal(ctx)</code> with a <code>TimeoutError</code>. Only <code>setTimeout</code> and <code>AbortController</code> are used, so it behaves the same on Node, Bun and Workers.',
      'Ele faz uma corrida entre o pipeline seguinte e um <code>setTimeout</code>. Ao expirar, responde <code>503 TIMEOUT</code> (ou <code>408 REQUEST_TIMEOUT</code>) em RFC 9457 e aborta o sinal de <code>getSignal(ctx)</code> com um <code>TimeoutError</code>. Só usa <code>setTimeout</code> e <code>AbortController</code>, então se comporta igual em Node, Bun e Workers.',
    ),
    order: l('Register it before the middleware and handler you want to bound; pass <code>getSignal(ctx)</code> to <code>fetch</code>, queries and streams.', 'Registre antes dos middlewares e do handler que quer limitar; passe <code>getSignal(ctx)</code> para <code>fetch</code>, consultas e streams.'),
    example: `import { createModule } from '@tupik/core';
import { getSignal, timeout } from '@tupik/middleware';

const reports = createModule('/reports')
  .use(timeout({ ms: 5_000 }))
  .get('/big', {
    access: 'authenticated',
    // «the upstream call stops when the budget ends|a chamada externa para quando o orçamento acaba»
    handler: async (ctx) => (await fetch('https://upstream.example/report', { signal: getSignal(ctx) })).json(),
  });`,
    options: [
      opt('ms', 'number', 'Required. Budget in milliseconds (> 0).', 'Obrigatório. Orçamento em milissegundos (> 0).'),
      opt('status', '408 | 503', '503 TIMEOUT. 408 REQUEST_TIMEOUT when the client is to blame.', '503 TIMEOUT. 408 REQUEST_TIMEOUT quando o cliente é o responsável.'),
    ],
    shape: 'interface TimeoutOptions { ms: number; status?: 408 | 503 }',
    errors: [
      l('A non-positive <code>ms</code> or another status throws at creation.', 'Um <code>ms</code> não positivo ou outro status faz a criação lançar um erro.'),
      l('A late result or error from the handler is ignored after the timeout answer.', 'Resultado ou erro tardio do handler é ignorado depois da resposta de timeout.'),
      l('Work that ignores the signal keeps running until it ends; the timer cannot kill it.', 'Trabalho que ignora o sinal continua até terminar; o timer não consegue matá-lo.'),
    ],
    whenNot: l('Not for streaming responses (SSE, downloads): the clock stops when the Response object is returned, not when the body ends.', 'Não serve para respostas em stream (SSE, downloads): o relógio para quando o objeto Response é devolvido, não quando o corpo termina.'),
  },
  {
    name: 'webhookSignature',
    slug: 'webhook-signature',
    title: l('Webhook signatures', 'Assinatura de webhooks'),
    description: l('Verify GitHub, Stripe, Asaas and custom webhooks: HMAC or token, time window and delivery dedup.', 'Verifique webhooks do GitHub, do Stripe, do Asaas e os seus próprios: HMAC ou token, janela de tempo e deduplicação.'),
    summary: l('HMAC or token checks, replay window and dedup for webhooks.', 'Checagem HMAC ou token, janela de tempo contra replay e dedup de webhooks.'),
    lead: l('Accept a webhook only when it really comes from the provider, only once, and keep the raw body for the handler.', 'Aceite um webhook só quando vem mesmo do provedor, uma vez só, e mantenha o corpo cru para o handler.'),
    signature: 'webhookSignature(options: WebhookSignatureOptions): MiddlewareHandler',
    what: l(
      "HMAC-SHA256 signatures (hex or base64, optional <code>sha256=</code> prefix, Stripe's <code>t=…,v1=…</code>) are checked with <code>crypto.subtle.verify</code>, in constant time, against any secret of a rotation list. A timestamp outside <code>toleranceSec</code> (default 5 min) is refused. <code>mode: 'token'</code> compares a static token in constant time. With a <code>store</code>, a delivery id seen before answers <code>200 { duplicate: true }</code> without calling the handler. Presets: <code>github</code>, <code>stripe</code>, <code>asaas</code>.",
      "Assinaturas HMAC-SHA256 (hex ou base64, prefixo <code>sha256=</code> opcional, o <code>t=…,v1=…</code> da Stripe) são conferidas com <code>crypto.subtle.verify</code>, em tempo constante, contra qualquer segredo de uma lista de rotação. Um timestamp fora de <code>toleranceSec</code> (padrão 5 min) é recusado. <code>mode: 'token'</code> compara um token fixo em tempo constante. Com um <code>store</code>, um id de entrega já visto responde <code>200 { duplicate: true }</code> sem chamar o handler. Presets: <code>github</code>, <code>stripe</code>, <code>asaas</code>.",
    ),
    order: l(
      'Put it on the webhook module only, before the handler. The body is read from a clone: <code>ctx.req.text()</code> and <code>getRawBody(ctx)</code> still work. A failed or 5xx delivery releases its id, so the provider retry goes through.',
      'Coloque só no módulo do webhook, antes do handler. O corpo é lido de um clone: <code>ctx.req.text()</code> e <code>getRawBody(ctx)</code> continuam funcionando. Uma entrega que falha ou dá 5xx libera o id, para que a nova tentativa do provedor seja aceita.',
    ),
    example: `import { createModule } from '@tupik/core';
import { D1TtlStore, webhookSignature } from '@tupik/middleware';

const deliveries = new D1TtlStore({ database: (env) => (env as Env).DB });

const hooks = createModule('/webhooks')
  .use(webhookSignature({ preset: 'asaas', secret: env.ASAAS_WEBHOOK_TOKEN, store: deliveries }))
  // «the signature is the check; there is no user|a assinatura é a checagem; não há usuário»
  .post('/asaas', { access: 'public', handler: async (ctx) => handlePayment(await ctx.req.json()) });

const github = createModule('/webhooks/github')
  .use(webhookSignature({ preset: 'github', secret: [env.GH_SECRET_NEW, env.GH_SECRET_OLD], store: deliveries }))
  .post('/', { access: 'public', handler: () => ({ ok: true }) });`,
    options: [
      opt('preset', "'github' | 'stripe' | 'asaas'", 'Provider defaults (header, format, delivery id); other options override them.', 'Padrões do provedor (header, formato, id de entrega); as outras opções os sobrescrevem.'),
      opt('secret / token', 'string | readonly string[]', 'Required. Several values during a rotation.', 'Obrigatório. Vários valores durante uma rotação.'),
      opt('header, prefix, encoding, format', 'string', "Custom HMAC: signature header, 'sha256=', 'hex' | 'base64', 'plain' | 'stripe'.", "HMAC próprio: header da assinatura, 'sha256=', 'hex' | 'base64', 'plain' | 'stripe'."),
      opt('timestampHeader, toleranceSec', 'string, number', 'Signs "<timestamp>.<body>"; 300 s window.', 'Assina "<timestamp>.<body>"; janela de 300 s.'),
      opt('store, deliveryId, dedupeTtlMs', 'TtlStore, string | fn, number', 'Dedup by header or body id; 24 h.', 'Deduplica pelo header ou pelo id do corpo; 24 h.'),
      opt('storeRetries, storeRetryDelayMs, onStoreError', 'number, number, (error, { operation }) => void', '2, 50 ms, console.error. A store that still fails after the handler ran is reported, and the provider gets the answer of the handler.', '2, 50 ms, console.error. Um store que ainda falha depois do handler é reportado, e o provedor recebe a resposta do handler.'),
      opt('maxBytes', 'number', '1 MiB. Larger bodies answer 413.', '1 MiB. Corpos maiores respondem 413.'),
    ],
    shape: 'type WebhookSignatureOptions = HmacWebhookOptions | TokenWebhookOptions | PresetWebhookOptions',
    errors: [
      l('Bad or missing signature, token or timestamp: <code>401 WEBHOOK_SIGNATURE_INVALID</code> (one code for all, no oracle).', 'Assinatura, token ou timestamp inválido ou ausente: <code>401 WEBHOOK_SIGNATURE_INVALID</code> (um código só, sem oráculo).'),
      l('An empty secret list, an unknown preset or a missing header throws at creation.', 'Uma lista de segredos vazia, um preset desconhecido ou um header ausente faz a criação lançar um erro.'),
      l('Dedup runs only after the signature passes, so forged ids cannot poison the store. <code>KVTtlStore</code> is not atomic: two racing deliveries may both pass.', 'A dedup só roda depois da assinatura passar, então ids forjados não envenenam o store. O <code>KVTtlStore</code> não é atômico: duas entregas simultâneas podem passar.'),
    ],
    whenNot: l('Token mode (Asaas) has no signature over the body: anyone with the token can send events, so keep it secret and check the event against the provider API for money moves.', 'O modo token (Asaas) não assina o corpo: quem tem o token envia eventos, então guarde-o em segredo e confira o evento na API do provedor para movimentos de dinheiro.'),
  },
  {
    name: 'idempotency',
    slug: 'idempotency',
    title: l('Idempotency', 'Idempotência'),
    description: l('Honor the Idempotency-Key header: replay the first response, 422 on reuse, 409 while running.', 'Respeite o header Idempotency-Key: repita a primeira resposta, responda 422 no reuso e 409 enquanto a requisição ainda roda.'),
    summary: l('Idempotency-Key with stored first responses.', 'Idempotency-Key com a primeira resposta guardada.'),
    lead: l('Let clients retry a POST safely: the same key returns the same result instead of charging twice.', 'Deixe o cliente repetir um POST com segurança: a mesma chave devolve o mesmo resultado em vez de cobrar duas vezes.'),
    signature: 'idempotency(options: IdempotencyOptions): MiddlewareHandler',
    what: l(
      'For <code>POST</code> and <code>PATCH</code> with an <code>Idempotency-Key</code>, the first response (status, headers except <code>set-cookie</code> and <code>ratelimit-*</code>, body) is kept per key, principal and route, and replayed with <code>idempotent-replayed: true</code>. The same key with another body answers <code>422 IDEMPOTENCY_KEY_REUSED</code>; a retry while the first request still runs answers <code>409 IDEMPOTENCY_IN_PROGRESS</code>. Thrown errors and 5xx are not kept, so the client can retry.',
      'Para <code>POST</code> e <code>PATCH</code> com <code>Idempotency-Key</code>, a primeira resposta (status, headers menos <code>set-cookie</code> e <code>ratelimit-*</code>, corpo) é guardada por chave, principal e rota, e repetida com <code>idempotent-replayed: true</code>. A mesma chave com outro corpo responde <code>422 IDEMPOTENCY_KEY_REUSED</code>; uma nova tentativa enquanto a primeira ainda roda responde <code>409 IDEMPOTENCY_IN_PROGRESS</code>. Erros lançados e respostas 5xx não ficam guardados, então o cliente pode tentar de novo.',
    ),
    order: l('Register it on the routes with side effects, after the session or JWT middleware that <code>authenticate</code> reads. It runs before <code>access</code>, so <code>principal</code> reads the caller with <code>await ctx.getPrincipal()</code> (the app\'s <code>authenticate</code>, run once per request and reused by <code>access</code>). Put <code>rateLimit</code> before it: the limiter then counts a replay too and gives it the current <code>ratelimit-*</code> values. After a 429, the client waits and sends the same key again, never a new one.', 'Registre nas rotas com efeitos colaterais, depois do middleware de sessão ou JWT que o <code>authenticate</code> lê. Ele roda antes do <code>access</code>, então a opção <code>principal</code> identifica quem chama com <code>await ctx.getPrincipal()</code> (o <code>authenticate</code> do app, executado uma vez por requisição e reaproveitado pelo <code>access</code>). Ponha o <code>rateLimit</code> antes dele: assim o limite também conta a resposta repetida e ela leva os valores atuais de <code>ratelimit-*</code>. Depois de um 429, o cliente espera e manda a mesma chave de novo, nunca uma nova.'),
    example: `import { createModule } from '@tupik/core';
import { D1TtlStore, idempotency } from '@tupik/middleware';

const payments = createModule('/payments')
  .use(idempotency({
    store: new D1TtlStore({ database: (env) => (env as Env).DB }), // «atomic claim|reserva atômica»
    principal: async (ctx) => (await ctx.getPrincipal())?.id, // «keys never collide across users|chaves de usuários diferentes nunca colidem»
    required: true,
  }))
  .post('/', { access: 'authenticated', handler: (ctx) => charge(ctx.body) });`,
    options: [
      opt('store', 'TtlStore', 'Required. MemoryTtlStore, D1TtlStore, PgTtlStore of @tupik/postgres and RedisTtlStore of @tupik/redis are atomic; KVTtlStore can race. Redis can lose a key: not for payments.', 'Obrigatório. MemoryTtlStore, D1TtlStore, o PgTtlStore do @tupik/postgres e o RedisTtlStore do @tupik/redis são atômicos; KVTtlStore pode sofrer condição de corrida. O Redis pode perder uma chave: não use para pagamento.'),
      opt('principal', '(ctx) => Awaitable<string | undefined>', 'Absent. Keys of different callers never collide. May be async.', 'Ausente. Chaves de chamadores diferentes nunca colidem. Pode ser async.'),
      opt('ttlMs', 'number', '24 h.', '24 h.'),
      opt('pendingTtlMs', 'number', 'ttlMs. How long an unfinished attempt holds its key; keep it above the longest run of the handler.', 'ttlMs. Por quanto tempo uma tentativa inacabada segura a chave; deixe-o acima da execução mais longa do handler.'),
      opt('methods', 'readonly string[]', "['POST', 'PATCH'].", "['POST', 'PATCH']."),
      opt('required', 'boolean', 'false. true answers 400 IDEMPOTENCY_KEY_REQUIRED without the header.', 'false. true responde 400 IDEMPOTENCY_KEY_REQUIRED sem o header.'),
      opt('storeRetries, storeRetryDelayMs, onStoreError', 'number, number, (error, { operation }) => void', '2, 50 ms, console.error. A store that still fails after the handler ran is reported, and the client gets the response of the handler; the key answers 409 until pendingTtlMs.', '2, 50 ms, console.error. Um store que ainda falha depois do handler é reportado, e o cliente recebe a resposta do handler; a chave responde 409 até pendingTtlMs.'),
      opt('maxBytes', 'number', '1 MiB for the request fingerprint and the stored response. A larger response is read only up to this size (not at all when its content-length is larger), is not stored and still reaches the client whole.', '1 MiB para o fingerprint da requisição e a resposta guardada. Uma resposta maior é lida só até esse tamanho (nem é lida quando o content-length já é maior), não é guardada e chega inteira ao cliente.'),
    ],
    shape: 'interface IdempotencyOptions { store; principal?; ttlMs?; pendingTtlMs?; methods?; required?; maxBytes?; storeRetries?; storeRetryDelayMs?; onStoreError? }',
    errors: [
      l('A key outside 1 to 255 visible ASCII characters: <code>400 IDEMPOTENCY_KEY_INVALID</code>.', 'Chave fora de 1 a 255 caracteres ASCII visíveis: <code>400 IDEMPOTENCY_KEY_INVALID</code>.'),
      l('Streams (<code>text/event-stream</code>) and responses over <code>maxBytes</code> are not stored.', 'Streams (<code>text/event-stream</code>) e respostas acima de <code>maxBytes</code> não são guardadas.'),
      l('If the process dies mid-request, the key stays pending until <code>pendingTtlMs</code> (default <code>ttlMs</code>): retries get 409 meanwhile, because nobody knows whether the operation took effect.', 'Se o processo morrer no meio, a chave fica pendente até <code>pendingTtlMs</code> (padrão <code>ttlMs</code>): novas tentativas recebem 409 nesse tempo, porque ninguém sabe se a operação teve efeito.'),
    ],
    whenNot: l('It does not make the handler itself transactional: a crash after the charge and before the store write can still run twice; keep a unique constraint in your database too.', 'Não torna o handler transacional: se o processo cair depois da cobrança e antes da gravação no store, o handler ainda pode executar duas vezes; mantenha também uma restrição única no banco.'),
  },
  {
    name: 'captcha',
    slug: 'captcha',
    title: l('Captcha', 'Captcha'),
    description: l('Verify Cloudflare Turnstile tokens on public forms, failing closed when the secret or the API is missing.', 'Verifique tokens do Cloudflare Turnstile em formulários públicos, e recuse a requisição quando faltar o segredo ou a API.'),
    summary: l('Turnstile verification that fails closed.', 'Verificação Turnstile que bloqueia em caso de falha.'),
    lead: l('Stop bots on sign-up and lead forms with Turnstile, and never silently skip the check in production.', 'Pare bots em cadastros e formulários de lead com Turnstile, e nunca deixe a checagem de lado em silêncio em produção.'),
    signature: 'captcha(options: CaptchaOptions): MiddlewareHandler',
    what: l(
      'On <code>POST</code>, <code>PUT</code>, <code>PATCH</code> and <code>DELETE</code> it sends the token (<code>cf-turnstile-response</code> header or JSON field) to Turnstile siteverify with the secret and, when <code>clientIp()</code> ran, the <code>remoteip</code>. Only <code>success: true</code> (and the expected <code>hostname</code>/<code>action</code>, when set) lets the request through.',
      'Em <code>POST</code>, <code>PUT</code>, <code>PATCH</code> e <code>DELETE</code> ele envia o token (header ou campo JSON <code>cf-turnstile-response</code>) ao siteverify do Turnstile com o segredo e, quando o <code>clientIp()</code> rodou, o <code>remoteip</code>. Só <code>success: true</code> (e o <code>hostname</code>/<code>action</code> esperados, quando definidos) deixa a requisição passar.',
    ),
    order: l('Register it on the public form routes, after <code>clientIp()</code>. Tokens are single-use: reset the widget after each submit.', 'Registre nas rotas de formulário público, depois do <code>clientIp()</code>. Tokens são de uso único: reinicie o widget depois de cada envio.'),
    example: `import { createModule } from '@tupik/core';
import { captcha, clientIp } from '@tupik/middleware';

const signup = createModule('/signup')
  .use(clientIp({ trust: 'cloudflare' }))
  .use(captcha({
    secret: env.TURNSTILE_SECRET,
    production: env.ENVIRONMENT === 'production', // «missing secret → throws|segredo ausente → lança»
    allowMissingSecretInDev: true,
    hostname: 'app.example.com',
  }))
  .post('/', { access: 'public', handler: (ctx) => createAccount(ctx.body) });`,
    options: [
      opt('secret', 'string | undefined', 'Required unless allowMissingSecretInDev (never in production).', 'Obrigatório, salvo allowMissingSecretInDev (nunca em produção).'),
      opt('allowMissingSecretInDev, production', 'boolean', 'false. Explicit opt-out for local dev; production: true always throws without a secret.', 'false. Saída explícita para dev local; com production: true, a falta de segredo sempre lança um erro.'),
      opt('token', '(ctx) => string | undefined', 'cf-turnstile-response header, then JSON body field.', 'Header cf-turnstile-response, depois o campo JSON.'),
      opt('hostname, action', 'string', 'Absent. Expected values from siteverify.', 'Ausente. Valores esperados do siteverify.'),
      opt('methods, timeoutMs, fetch', 'string[], number, fn', 'Unsafe methods, 10 s, globalThis.fetch.', 'Métodos inseguros, 10 s, globalThis.fetch.'),
    ],
    shape: 'interface CaptchaOptions { secret; allowMissingSecretInDev?; production?; token?; hostname?; action?; methods?; fetch?; timeoutMs? }',
    errors: [
      l('Missing, oversized or rejected token: <code>403 CAPTCHA_INVALID</code>.', 'Token ausente, grande demais ou recusado: <code>403 CAPTCHA_INVALID</code>.'),
      l('Siteverify down, slow or not OK: <code>503 CAPTCHA_UNAVAILABLE</code> (fail closed).', 'Siteverify fora do ar, lento ou com erro: <code>503 CAPTCHA_UNAVAILABLE</code> (a requisição é recusada).'),
      l('No secret without the explicit dev flag, or with <code>production: true</code>, throws at creation.', 'Sem segredo e sem a flag explícita de dev, ou com <code>production: true</code>, faz a criação lançar um erro.'),
    ],
    whenNot: l('It slows bots down; it is not authentication or a rate limit. Keep <code>rateLimit</code> on the same routes.', 'Ele desacelera bots; não é autenticação nem limite de requisições. Mantenha o <code>rateLimit</code> nas mesmas rotas.'),
  },
  {
    name: 'apiKey',
    slug: 'api-key',
    title: l('API keys', 'Chaves de API'),
    description: l('Authenticate with prefixed API keys, store only their SHA-256 and check scopes per route.', 'Autentique com chaves de API prefixadas, guarde só o SHA-256 e confira os escopos de cada rota.'),
    summary: l('Prefixed keys, hash-only storage and scopes.', 'Chaves com prefixo, só o hash guardado e checagem de escopos.'),
    lead: l('Give integrations their own keys, keep only a hash in the database and limit what each key can do.', 'Dê chaves próprias para integrações, guarde só um hash no banco e limite o que cada chave pode fazer.'),
    signature: 'apiKey<TPrincipal>(options: ApiKeyOptions<TPrincipal>): ApiKeyMiddleware<TPrincipal>',
    what: l(
      'The key comes from <code>x-api-key</code> or <code>Authorization: Bearer</code> and must start with <code>prefix</code>. Only <code>hashApiKey(key)</code> (hex SHA-256) reaches your <code>lookup</code>; the hash it returns is compared again in constant time, then expiry and <code>scopes</code>. <code>keys.get(ctx)</code> returns <code>{ principal, scopes }</code>. <code>generateApiKey(prefix)</code> creates <code>{ key, hash }</code>: show the key once, store the hash.',
      'A chave vem de <code>x-api-key</code> ou <code>Authorization: Bearer</code> e precisa começar com <code>prefix</code>. Só <code>hashApiKey(key)</code> (SHA-256 em hex) chega ao seu <code>lookup</code>. O hash devolvido é comparado de novo, em tempo constante; depois, conferem-se a validade e os <code>scopes</code>. <code>keys.get(ctx)</code> devolve <code>{ principal, scopes }</code>. <code>generateApiKey(prefix)</code> cria <code>{ key, hash }</code>: mostre a chave uma vez, guarde o hash.',
    ),
    order: l('Register it on the integration module, before <code>tenant</code>, <code>idempotency</code> and <code>audit</code>, which can read the principal.', 'Registre no módulo de integração, antes de <code>tenant</code>, <code>idempotency</code> e <code>audit</code>, que podem ler o principal.'),
    example: `import { createModule } from '@tupik/core';
import { apiKey, generateApiKey } from '@tupik/middleware';

const { key, hash } = await generateApiKey('tpk_live_'); // «show key once, store hash|mostre a chave uma vez, guarde o hash»

const keys = apiKey<{ workspaceId: string }>({
  prefix: 'tpk_live_',
  scopes: ['orders:read'],
  lookup: (digest) => db.findApiKeyByHash(digest), // «{ hash, principal, scopes, expiresAt? }|{ hash, principal, scopes, expiresAt? }»
});

// «with createApp({ authenticate: (ctx) => keys.get(ctx).principal }) the key feeds access|com createApp({ authenticate: (ctx) => keys.get(ctx).principal }) a chave alimenta o access»
const v1 = createModule('/v1')
  .use(keys)
  .get('/orders', { access: 'authenticated', handler: (ctx) => listOrders(keys.get(ctx).principal) });`,
    options: [
      opt('prefix', 'string', 'Required. 1 to 32 characters of [A-Za-z0-9_-]; helps secret scanners.', 'Obrigatório. De 1 a 32 caracteres de [A-Za-z0-9_-]. Ajuda scanners de segredos a reconhecer a chave.'),
      opt('lookup', '(hash, ctx) => ApiKeyRecord | undefined', 'Required. Find the key by hash; undefined when unknown or revoked.', 'Obrigatório. Busca a chave pelo hash; devolve undefined quando ela é desconhecida ou revogada.'),
      opt('scopes', 'readonly string[]', 'None. Every scope listed is required.', 'Nenhum. Todos os escopos listados são exigidos.'),
    ],
    shape: 'interface ApiKeyRecord<TPrincipal> { hash: string; principal: TPrincipal; scopes: readonly string[]; expiresAt?: number }',
    errors: [
      l('Missing, foreign, unknown or expired key: <code>401 API_KEY_INVALID</code> with <code>WWW-Authenticate: Bearer</code>.', 'Chave ausente, com prefixo diferente, desconhecida ou expirada: <code>401 API_KEY_INVALID</code> com <code>WWW-Authenticate: Bearer</code>.'),
      l('Missing scope: <code>403 INSUFFICIENT_SCOPE</code>.', 'Falta um escopo: <code>403 INSUFFICIENT_SCOPE</code>.'),
      l('A bad prefix or a missing <code>lookup</code> throws at creation.', 'Um prefixo inválido ou um <code>lookup</code> ausente faz a criação lançar um erro.'),
    ],
    whenNot: l('For browser users, use <code>session</code>: a key in front-end code is public. SHA-256 is fine for 32 random bytes; never use it for passwords.', 'Para usuários no navegador, use <code>session</code>: uma chave no front-end é pública. SHA-256 serve para 32 bytes aleatórios; nunca use para senhas.'),
  },
  {
    name: 'audit',
    slug: 'audit',
    title: l('Audit trail', 'Trilha de auditoria'),
    description: l('Record who accessed what (principal, tenant, record ids, status) in a pluggable sink, never the body.', 'Registre quem acessou o quê (principal, tenant, ids, status) num sink plugável, nunca o corpo.'),
    summary: l('Access trail per request, without bodies.', 'Trilha de acesso por requisição, sem corpos.'),
    lead: l('Keep an access trail for sensitive data, such as health records, without copying the data into the trail.', 'Mantenha uma trilha de acesso para dados sensíveis, como prontuários, sem copiar o dado para a trilha.'),
    signature: 'audit(options: AuditOptions): MiddlewareHandler',
    what: l(
      'After each request it builds an <code>AuditEvent</code> (time, method, path without query, principal, tenant from <code>tenant()</code>, ids from route params ending in <code>id</code>, status, duration, IP from <code>clientIp()</code> masked, request id) and hands it to <code>sink</code> through <code>waitUntil</code> when the runtime has it. A handler that throws is recorded as 500 and the error goes on.',
      'Depois de cada requisição ele monta um <code>AuditEvent</code> (hora, método, caminho sem query, principal, tenant do <code>tenant()</code>, ids dos params da rota terminados em <code>id</code>, status, duração, IP do <code>clientIp()</code> mascarado, id da requisição) e entrega ao <code>sink</code> via <code>waitUntil</code>, quando o runtime oferece. Quando o handler lança um erro, o evento registra 500 e o erro continua sendo propagado.',
    ),
    order: l('Register it after <code>clientIp</code>, <code>requestId</code>, authentication and <code>tenant</code>, on the modules that touch sensitive records.', 'Registre depois de <code>clientIp</code>, <code>requestId</code>, autenticação e <code>tenant</code>, nos módulos que tocam registros sensíveis.'),
    example: `import { createModule } from '@tupik/core';
import { audit } from '@tupik/middleware';

const records = createModule('/patients')
  .use(audit({
    principal: (ctx) => sessions.get(ctx).userId,
    sink: (event, ctx) => saveAccess(ctx.runtime.env, event), // «e.g. INSERT into an access table|ex.: INSERT numa tabela de acessos»
  }))
  .get('/:patientId', {
    access: 'authenticated', // «audit records; access decides|o audit registra; o access decide»
    handler: (ctx) => loadPatient(ctx.params.patientId),
  });`,
    options: [
      opt('sink', '(event: AuditEvent, ctx) => void | Promise<void>', 'Required. Its failures are swallowed.', 'Obrigatório. Se o sink falhar, o erro é ignorado.'),
      opt('principal', '(ctx) => string | undefined', 'Absent. Who is acting.', 'Ausente. Identifica quem está agindo.'),
      opt('params', 'readonly string[]', 'Every param whose name ends in id.', 'Todo param cujo nome termina em id.'),
      opt('maskIp', 'boolean', 'true (IPv4 /24, IPv6 /48).', 'true (IPv4 /24, IPv6 /48).'),
    ],
    shape: 'interface AuditEvent { at; method; path; principal?; tenant?; ids; status; durationMs; ip?; requestId? }',
    errors: [
      l('A missing <code>sink</code> throws at creation.', 'Um <code>sink</code> ausente faz a criação lançar um erro.'),
      l('A failing sink never breaks the request; on Node and Bun the write is detached, so a crash right after the response can lose it.', 'Um sink que falha nunca quebra a requisição; em Node e Bun a gravação é feita em segundo plano, então uma queda logo após a resposta pode perdê-la.'),
      l('Requests the engine refuses before middleware (413, 415, validation 400) are not recorded, unless the app is created with <code>middlewareFirst: true</code>.', 'Requisições que o engine recusa antes dos middlewares (413, 415, 400 de validação) não são registradas, a não ser que o app seja criado com <code>middlewareFirst: true</code>.'),
    ],
    whenNot: l('It records access, not content: it never stores bodies, so it is not a change history. If an access must be saved before the data leaves, write it inside the handler.', 'Ele registra acesso, não conteúdo: nunca guarda corpos, então não é histórico de alterações. Se o acesso precisa ser gravado antes que o dado saia, grave dentro do handler.'),
  },
  {
    name: 'errorReporter',
    slug: 'error-reporter',
    title: l('Error reporter', 'Relator de erros'),
    description: l('Send unexpected errors to a Sentry-compatible DSN, with sensitive fields redacted, without blocking the response.', 'Envie erros inesperados a um DSN compatível com Sentry, com os campos sensíveis ocultados e sem travar a resposta.'),
    summary: l('Sentry-compatible error reports, redacted.', 'Relatórios de erro compatíveis com Sentry, com dados ocultados.'),
    lead: l('Get notified of crashes with a Sentry-compatible collector, while credentials and personal data stay out of the report.', 'Seja avisado de falhas com um coletor compatível com Sentry, sem credenciais nem dados pessoais no relatório.'),
    signature: 'errorReporter(options: ErrorReporterOptions): MiddlewareHandler',
    what: l(
      'When the pipeline throws (except <code>HttpError</code> below 500), it builds a Sentry envelope (exception type and message, method, URL without query, headers, request id), cleans it with the <code>@tupik/infra</code> redaction (credentials, cookies, CPF... redacted at any depth, IPs masked) and posts it to the DSN after the response, with <code>ctx.runtime.executionCtx.waitUntil</code> on Workers. The error is rethrown to the app.',
      'Quando o pipeline lança um erro (exceto um <code>HttpError</code> abaixo de 500), ele monta um envelope Sentry (tipo e mensagem da exceção, método, URL sem query, headers, id da requisição), limpa com a redação do <code>@tupik/infra</code> (credenciais, cookies, CPF... ocultados em qualquer profundidade, IPs mascarados) e envia ao DSN depois da resposta, com <code>ctx.runtime.executionCtx.waitUntil</code> no Workers. O erro é relançado para o app.',
    ),
    order: l('Register it with <code>app.use</code>, after <code>requestId()</code>, so it wraps every route.', 'Registre com <code>app.use</code>, depois do <code>requestId()</code>, para envolver todas as rotas.'),
    example: `import { createApp } from '@tupik/core';
import { errorReporter, requestId } from '@tupik/middleware';

const app = createApp()
  .use(requestId())
  .use(errorReporter({
    dsn: env.ERRORS_DSN, // «https://<key>@errors.example.com/<project>|https://<chave>@errors.example.com/<projeto>»
    environment: 'production',
    release: '1.4.2',
    errorDetail: 'name', // «drop messages that may carry user data|descarta mensagens que podem ter dado do usuário»
  }));`,
    options: [
      opt('dsn', 'string', 'Required. https://<public key>@<host>[/<path>]/<project id>.', 'Obrigatório. https://<chave pública>@<host>[/<caminho>]/<id do projeto>.'),
      opt('environment, release', 'string', 'Absent. Copied to the event.', 'Ausente. São copiados para o evento.'),
      opt('redact', 'readonly string[]', 'Extra keys on top of DEFAULT_REDACT_KEYS.', 'Chaves extras além de DEFAULT_REDACT_KEYS.'),
      opt('errorDetail', "'name' | 'message'", "'message'. 'name' sends only the error class.", "'message'. 'name' envia só a classe do erro."),
      opt('sampleRate, shouldReport, fetch', 'number, fn, fn', '1, all but HttpError < 500, globalThis.fetch.', '1, todos menos HttpError < 500, globalThis.fetch.'),
    ],
    shape: 'interface ErrorReporterOptions { dsn; environment?; release?; redact?; errorDetail?; sampleRate?; shouldReport?; fetch? }',
    errors: [
      l('An invalid DSN or <code>sampleRate</code> outside 0 to 1 throws at creation.', 'Um DSN inválido, ou um <code>sampleRate</code> fora de 0 a 1, faz a criação lançar um erro.'),
      l('Transport failures are swallowed; on Node and Bun the send is detached, so a crash right after can lose it.', 'Se o envio falhar, o erro é ignorado; em Node e Bun o envio roda em segundo plano, então uma queda logo depois pode perdê-lo.'),
      l('Errors answered by the engine before middleware (413, 415, validation) are not reported.', 'Erros respondidos pelo engine antes dos middlewares (413, 415, validação) não são relatados.'),
    ],
    whenNot: l('Error messages are kept by default and may still carry personal data the redaction cannot see; use <code>errorDetail: \'name\'</code> where that matters. It sends no stack traces.', 'Por padrão, as mensagens de erro são enviadas e ainda podem conter dados pessoais que a redação não detecta; use <code>errorDetail: \'name\'</code> onde isso importa. Ele não envia stack traces.'),
  },
  {
    name: 'etag',
    slug: 'etag',
    title: l('ETag', 'ETag'),
    description: l('Add ETags to GET responses and answer 304 Not Modified on If-None-Match.', 'Adicione ETags a respostas GET e responda 304 Not Modified quando o If-None-Match casar.'),
    summary: l('ETag and 304 for unchanged GET responses.', 'ETag e 304 para respostas GET sem mudança.'),
    lead: l('Save bandwidth on repeated reads: clients that already have the response get an empty 304.', 'Economize banda em leituras repetidas: quem já tem a resposta recebe um 304 vazio.'),
    signature: 'etag(options?: EtagOptions): MiddlewareHandler',
    what: l(
      'For <code>200</code> responses to <code>GET</code>/<code>HEAD</code> it hashes the body (SHA-256, weak <code>W/"..."</code> by default) unless the handler already set an <code>ETag</code>, then answers <code>304</code> (with <code>ETag</code>, <code>Cache-Control</code>, <code>Vary</code>...) when <code>If-None-Match</code> matches, using weak comparison.',
      'Para respostas <code>200</code> de <code>GET</code>/<code>HEAD</code> ele faz o hash do corpo (SHA-256, fraco <code>W/"..."</code> por padrão) a menos que o handler já tenha definido um <code>ETag</code>, e responde <code>304</code> (com <code>ETag</code>, <code>Cache-Control</code>, <code>Vary</code>...) quando o <code>If-None-Match</code> casa, com comparação fraca.',
    ),
    order: l('Register it after <code>compress</code> in the list (so it runs inside it and hashes the uncompressed body) on read-heavy modules.', 'Registre depois do <code>compress</code> na lista (para rodar por dentro e fazer hash do corpo sem compressão) em módulos com muitas leituras.'),
    example: `import { createModule } from '@tupik/core';
import { etag } from '@tupik/middleware';

const catalog = createModule('/catalog')
  .use(etag()) // «W/"<sha256>" and 304 on If-None-Match|W/"<sha256>" e 304 no If-None-Match»
  .get('/products', { access: 'public', handler: () => listProducts() });`,
    options: [opt('weak', 'boolean', 'true. false emits strong "..." tags.', 'true. false emite tags fortes "...".')],
    shape: 'interface EtagOptions { weak?: boolean }',
    errors: [
      l('Only <code>200</code> to <code>GET</code>/<code>HEAD</code>; other statuses and methods pass untouched.', 'Só <code>200</code> de <code>GET</code>/<code>HEAD</code>; outros status e métodos passam intactos.'),
      l('<code>text/event-stream</code> is skipped; any other body is buffered to be hashed.', '<code>text/event-stream</code> é ignorado; qualquer outro corpo é bufferizado para o hash.'),
    ],
    whenNot: l('For large or generated-on-the-fly bodies, set the ETag in the handler from a version column instead: hashing still runs the handler and reads the whole body.', 'Para corpos grandes ou gerados na hora, defina o ETag no handler a partir de uma coluna de versão: o hash ainda roda o handler e lê o corpo inteiro.'),
  },
  {
    name: 'cacheControl',
    slug: 'cache-control',
    title: l('Cache-Control', 'Cache-Control'),
    description: l('Set Cache-Control per route, with no-store for authenticated responses, writes and errors.', 'Defina Cache-Control por rota, com no-store para respostas autenticadas, escritas e erros.'),
    summary: l('Per-route Cache-Control, no-store when authenticated.', 'Cache-Control por rota, no-store quando autenticado.'),
    lead: l('Cache public pages and never let a personal response land in a shared cache by mistake.', 'Faça cache de páginas públicas e nunca deixe uma resposta pessoal ser guardada em um cache compartilhado por engano.'),
    signature: 'cacheControl(options: CacheControlOptions): MiddlewareHandler',
    what: l(
      '<code>value</code> goes on anonymous <code>GET</code>/<code>HEAD</code> responses with status 2xx or 3xx. Everything else gets <code>no-store</code>: requests with <code>authorization</code> or <code>cookie</code>, responses that set a cookie, writes and errors. A value the handler already set is kept.',
      '<code>value</code> vai nas respostas anônimas de <code>GET</code>/<code>HEAD</code> com status 2xx ou 3xx. Todo o resto recebe <code>no-store</code>: requisições com <code>authorization</code> ou <code>cookie</code>, respostas que definem cookie, escritas e erros. Um valor já definido pelo handler é mantido.',
    ),
    order: l('Register it per module, with the value that fits those routes.', 'Registre por módulo, com o valor que serve para aquelas rotas.'),
    example: `import { createModule } from '@tupik/core';
import { cacheControl } from '@tupik/middleware';

const pub = createModule('/public')
  .use(cacheControl({ value: 'public, max-age=300' })) // «no-store when a cookie is present|no-store quando há cookie»
  .get('/plans', { access: 'public', handler: () => listPlans() });`,
    options: [
      opt('value', 'string', 'Required. Value for anonymous, successful reads.', 'Obrigatório. Valor para leituras anônimas com sucesso.'),
      opt('authenticated', '(ctx, response) => boolean', 'authorization or cookie on the request, or set-cookie on the response.', 'authorization ou cookie na requisição, ou set-cookie na resposta.'),
    ],
    shape: 'interface CacheControlOptions { value: string; authenticated? }',
    errors: [
      l('An empty value or one with CR/LF throws at creation.', 'Um valor vazio, ou com CR/LF, faz a criação lançar um erro.'),
      l('Any cookie counts as authenticated by default (analytics cookies too): pass <code>authenticated</code> to narrow it.', 'Qualquer cookie conta como autenticado por padrão (inclusive de analytics): passe <code>authenticated</code> para restringir.'),
    ],
    whenNot: l('It does not add Vary: if the body changes with a header (language, auth), add <code>Vary</code> yourself before caching publicly.', 'Ele não adiciona Vary: se o corpo muda com um header (idioma, auth), adicione <code>Vary</code> antes de fazer cache público.'),
  },
  {
    name: 'edgeCache',
    slug: 'edge-cache',
    title: l('Edge cache', 'Cache na borda'),
    description: l('Serve public reads from the Cloudflare edge cache, decided by what each route declares.', 'Sirva leituras públicas do cache de borda da Cloudflare; quem decide é o que cada rota declara.'),
    summary: l('Workers Cache API for public routes only.', 'Cache API do Workers só para rotas públicas.'),
    lead: l('Answer repeated public reads from the edge without running the handler, and never cache a personal or authenticated response.', 'Responda leituras públicas repetidas pela borda sem rodar o handler, e nunca guarde uma resposta pessoal ou autenticada.'),
    signature: 'edgeCache(options: EdgeCacheOptions): MiddlewareHandler',
    what: l(
      'A hit answers before the handler runs; a miss runs it and stores a copy with <code>waitUntil</code>, so the response is not delayed. The route decides, not a list of paths: only <code>GET</code>s of routes whose <code>access</code> is <code>\'public\'</code> with no authentication (an optional one could answer per user), whose response schema has no <code>pii</code>, <code>health</code> or <code>secret</code> field, from requests without <code>authorization</code> or <code>cookie</code>. Only 200s without <code>set-cookie</code>, <code>private</code>, <code>no-store</code>, <code>no-cache</code> or <code>vary: *</code> are stored. The stored copy gets <code>s-maxage</code>; a hit answers with the <code>cache-control</code> the app sent.',
      'Um acerto responde antes de o handler rodar; uma falta roda o handler e guarda uma cópia com <code>waitUntil</code>, sem atrasar a resposta. Quem decide é a rota, não uma lista de caminhos. Só entram <code>GET</code> de rotas com <code>access</code> <code>\'public\'</code> e sem autenticação (uma opcional poderia responder por usuário), cujo schema de resposta não tem campo <code>pii</code>, <code>health</code> ou <code>secret</code>. A requisição também não pode trazer <code>authorization</code> nem <code>cookie</code>. Só respostas 200 sem <code>set-cookie</code>, <code>private</code>, <code>no-store</code>, <code>no-cache</code> ou <code>vary: *</code> são guardadas. A cópia guardada recebe <code>s-maxage</code>; um acerto responde com o <code>cache-control</code> que o app enviou.',
    ),
    order: l('Register it after the rate limiter (hits still count) and before the routes it should cover, on the app or on a module.', 'Registre depois do limitador de requisições (os acertos continuam contando) e antes das rotas que ele deve cobrir, no app ou num módulo.'),
    example: `import { createModule } from '@tupik/core';
import { edgeCache } from '@tupik/middleware';

const catalog = createModule('/catalog')
  .use(edgeCache({ maxAge: 300 })) // «5 minutes at the edge|5 minutos na borda»
  .get('/products/:id', { access: 'public', schema: { response: { 200: Product } }, handler: (ctx) => getProduct(ctx.params.id) });`,
    options: [
      opt('maxAge', 'number', 'Required. Seconds a stored response stays fresh (s-maxage).', 'Obrigatório. Segundos de validade da resposta guardada (s-maxage).'),
      opt('cache', 'EdgeCacheStore', 'caches.default when the runtime has it; elsewhere nothing is cached.', 'caches.default quando o runtime tem; fora dele nada é guardado.'),
      opt('key', '(ctx) => string', 'The request URL, path and query.', 'A URL da requisição, caminho e query.'),
      opt('header', 'boolean', 'false. true adds x-tupik-cache: HIT, MISS or BYPASS.', 'false. true adiciona x-tupik-cache: HIT, MISS ou BYPASS.'),
    ],
    shape: 'interface EdgeCacheOptions { maxAge: number; cache?; key?; header? }',
    errors: [
      l('A <code>maxAge</code> that is not a positive whole number throws at creation.', 'Um <code>maxAge</code> que não seja inteiro positivo faz a criação lançar um erro.'),
      l('The Workers Cache API works only on a custom domain or route: on <code>*.workers.dev</code> it stores nothing.', 'A Cache API do Workers só funciona com domínio próprio ou rota: em <code>*.workers.dev</code> ela não guarda nada.'),
      l('Each Cloudflare data center keeps its own copy; there is no global purge from here.', 'Cada data center da Cloudflare guarda sua cópia; não há purga global por aqui.'),
    ],
    whenNot: l('For data that must be fresh on every read (stock, balances), keep the route uncached; for per-user responses the middleware already bypasses, so there is nothing to configure.', 'Para dado que precisa estar atualizado em toda leitura (estoque, saldo), deixe a rota sem cache; o middleware já ignora respostas por usuário, sem nada a configurar.'),
  },
  {
    name: 'locale',
    slug: 'locale',
    title: l('Locale', 'Idioma (locale)'),
    description: l('Pick a typed locale from Accept-Language (q-values, base language) or your own choice.', 'Escolha um locale tipado a partir do Accept-Language (valores q, idioma base) ou da sua própria escolha.'),
    summary: l('Typed locale from Accept-Language.', 'Locale tipado pelo Accept-Language.'),
    lead: l('Answer in the language the user prefers, typed as one of the locales you support.', 'Responda no idioma que o usuário prefere, tipado como um dos locales que você suporta.'),
    signature: 'locale<TLocale>(options: LocaleOptions<TLocale>): LocaleMiddleware<TLocale>',
    what: l(
      'It tries <code>detect(ctx)</code> (a cookie, a query param, the profile), then each <code>Accept-Language</code> range by <code>q</code>: exact match first, then the base language (<code>pt</code> matches <code>pt-BR</code>), then <code>fallback</code>. <code>i18n.get(ctx)</code> is typed as the union of <code>locales</code>. Responses get <code>Content-Language</code> and <code>Vary: Accept-Language</code>.',
      'Ele tenta <code>detect(ctx)</code> (um cookie, um query param, o perfil), depois cada faixa do <code>Accept-Language</code> por <code>q</code>: casamento exato primeiro, depois o idioma base (<code>pt</code> casa com <code>pt-BR</code>), depois o <code>fallback</code>. <code>i18n.get(ctx)</code> é tipado como a união de <code>locales</code>. As respostas ganham <code>Content-Language</code> e <code>Vary: Accept-Language</code>.',
    ),
    order: l('Register it with <code>app.use</code> so every route can read the locale.', 'Registre com <code>app.use</code> para toda rota ler o locale.'),
    example: `import { createApp, createModule } from '@tupik/core';
import { locale } from '@tupik/middleware';

const i18n = locale({ locales: ['en', 'pt-BR'], fallback: 'en' });
const app = createApp().use(i18n);

app.register(
  createModule().get('/hello', {
    access: 'public',
    handler: (ctx) => ({ text: i18n.get(ctx) === 'pt-BR' ? 'Olá' : 'Hello' }), // «'en' | 'pt-BR'|'en' | 'pt-BR'»
  }),
);`,
    options: [
      opt('locales', 'readonly TLocale[]', 'Required. Supported locales.', 'Obrigatório. Locales suportados.'),
      opt('fallback', 'TLocale', 'Required. Must be one of locales.', 'Obrigatório. Precisa ser um dos locales.'),
      opt('detect', '(ctx) => string | undefined', 'Absent. Explicit choice checked first.', 'Ausente. Uma escolha explícita, conferida antes de tudo.'),
    ],
    shape: 'interface LocaleOptions<TLocale> { locales; fallback; detect? }',
    errors: [
      l('An empty list or a fallback outside it throws at creation (and fails typecheck).', 'Uma lista vazia, ou um fallback fora dela, faz a criação lançar um erro (e falha no typecheck).'),
      l('<code>i18n.get(ctx)</code> throws when the middleware did not run.', '<code>i18n.get(ctx)</code> lança quando o middleware não rodou.'),
    ],
    whenNot: l('It only picks a locale; translations, plurals and date formats stay with your i18n library.', 'Ele só escolhe o locale; traduções, plurais e formatos de data ficam com a sua biblioteca de i18n.'),
  },
  {
    name: 'maintenance',
    slug: 'maintenance',
    title: l('Maintenance mode', 'Modo de manutenção'),
    description: l('Answer 503 with Retry-After during maintenance, letting health checks or the ops team through.', 'Responda 503 com Retry-After durante a manutenção, deixando passar health checks ou a equipe.'),
    summary: l('503 + Retry-After with an allow rule.', '503 + Retry-After com regra de liberação.'),
    lead: l('Close the app for a migration with a proper 503, while your own checks still get in.', 'Feche o app para uma migração com um 503 correto, enquanto as suas checagens ainda entram.'),
    signature: 'maintenance(options: MaintenanceOptions): MiddlewareHandler',
    what: l(
      'While <code>enabled</code> (a constant or a per-request check, such as a KV flag) it answers <code>503 MAINTENANCE</code> as RFC 9457 with <code>Retry-After</code> in seconds or as a date. Requests <code>allow</code> accepts go on normally.',
      'Enquanto <code>enabled</code> (uma constante ou uma checagem por requisição, como uma flag no KV) ele responde <code>503 MAINTENANCE</code> em RFC 9457 com <code>Retry-After</code> em segundos ou como data. Requisições aceitas por <code>allow</code> seguem normalmente.',
    ),
    order: l('Register it first with <code>app.use</code>, so nothing else runs during maintenance.', 'Registre primeiro com <code>app.use</code>, para nada mais rodar durante a manutenção.'),
    example: `import { createApp } from '@tupik/core';
import { maintenance } from '@tupik/middleware';

const app = createApp().use(maintenance({
  enabled: async (ctx) => (await (ctx.runtime.env as Env).FLAGS.get('maintenance')) === 'on',
  retryAfter: 600,
  allow: (ctx) => new URL(ctx.req.url).pathname === '/health', // «health checks pass|health checks passam»
}));`,
    options: [
      opt('enabled', 'boolean | (ctx) => boolean | Promise<boolean>', 'Required.', 'Obrigatório.'),
      opt('retryAfter', 'number | Date', 'Absent. Seconds (integer) or end date.', 'Ausente. Segundos (inteiro) ou data de fim.'),
      opt('allow', '(ctx) => boolean | Promise<boolean>', 'Absent. Decides which requests are let through.', 'Ausente. Decide quais requisições são liberadas.'),
    ],
    shape: 'interface MaintenanceOptions { enabled; retryAfter?; allow? }',
    errors: [
      l('A negative or non-integer <code>retryAfter</code>, or an invalid Date, throws at creation.', 'Um <code>retryAfter</code> negativo ou não inteiro, ou um Date inválido, faz a criação lançar um erro.'),
      l('A function <code>enabled</code> runs on every request: keep it cheap (cached flag).', 'Uma função em <code>enabled</code> roda em toda requisição, então mantenha-a barata (com flag em cache).'),
    ],
    whenNot: l('It only covers routes this app serves; static assets and other workers keep answering.', 'Ele só cobre as rotas que este app serve; assets estáticos e outros workers continuam respondendo.'),
  },
  {
    name: 'basicAuth',
    slug: 'basic-auth',
    title: l('Basic auth', 'Basic auth'),
    description: l('Protect internal tools and staging with HTTP Basic, compared in constant time.', 'Proteja ferramentas internas e staging com HTTP Basic, com comparação em tempo constante.'),
    summary: l('HTTP Basic with constant-time checks.', 'HTTP Basic com comparação em tempo constante.'),
    lead: l('Put a password in front of a staging site or an internal page in one line.', 'Coloque uma senha na frente de um staging ou de uma página interna em uma linha.'),
    signature: 'basicAuth(options: BasicAuthOptions): MiddlewareHandler',
    what: l(
      'It decodes <code>Authorization: Basic</code> (UTF-8) and checks it against <code>users</code> (every entry compared in constant time, so timing does not reveal which name exists) or your <code>verify</code>. Failures answer <code>401 UNAUTHORIZED</code> with <code>WWW-Authenticate: Basic realm="...", charset="UTF-8"</code>.',
      'Ele decodifica <code>Authorization: Basic</code> (UTF-8) e confere contra <code>users</code> (todas as entradas comparadas em tempo constante, então o tempo não revela qual nome existe) ou o seu <code>verify</code>. Falhas respondem <code>401 UNAUTHORIZED</code> com <code>WWW-Authenticate: Basic realm="...", charset="UTF-8"</code>.',
    ),
    order: l('Register it with <code>app.use</code> (whole staging) or on one module (an admin page).', 'Registre com <code>app.use</code> (staging inteiro) ou em um módulo (uma página de admin).'),
    example: `import { createModule } from '@tupik/core';
import { basicAuth } from '@tupik/middleware';

const ops = createModule('/ops')
  .use(basicAuth({ users: { ops: env.OPS_PASSWORD }, realm: 'ops' }))
  // «basicAuth gates the module; no principal is set|o basicAuth protege o módulo; nenhum principal é definido»
  .get('/queues', { access: 'public', handler: () => queueStats() });`,
    options: [
      opt('users', 'Record<string, string>', 'username → password. Exactly one of users or verify.', 'usuário → senha. Exatamente um entre users e verify.'),
      opt('verify', '(username, password, ctx) => boolean | Promise<boolean>', 'Your own check (hash compare, directory).', 'Sua checagem, por exemplo com comparação de hash ou um diretório.'),
      opt('realm', 'string', "'Restricted'. No quotes, backslashes or control characters.", "'Restricted'. Sem aspas, barras invertidas ou caracteres de controle."),
    ],
    shape: 'type BasicAuthOptions = { realm? } & ({ users } | { verify })',
    errors: [
      l('An empty <code>users</code> map without <code>verify</code>, or an unsafe realm, throws at creation.', 'Um mapa <code>users</code> vazio sem <code>verify</code>, ou um realm inseguro, faz a criação lançar um erro.'),
      l('Malformed base64, invalid UTF-8 or no colon: 401.', 'Base64 malformado, UTF-8 inválido ou sem dois-pontos: 401.'),
    ],
    whenNot: l('Basic sends the password on every request and has no logout or rate limit: use HTTPS, add <code>rateLimit</code>, and use <code>session</code> for real users.', 'O Basic envia a senha em toda requisição e não tem logout nem limite: use HTTPS, adicione <code>rateLimit</code>, e use <code>session</code> para usuários de verdade.'),
  },
  {
    name: 'ipAllow',
    slug: 'ip-allow',
    title: l('IP allowlist', 'Lista de IPs permitidos'),
    description: l('Allow only IPv4/IPv6 addresses or CIDR ranges, using the IP resolved by clientIp.', 'Permita só endereços ou faixas CIDR IPv4/IPv6, usando o IP resolvido pelo clientIp.'),
    summary: l('CIDR allowlist on the trusted client IP.', 'Lista CIDR sobre o IP confiável do cliente.'),
    lead: l('Restrict an admin area or a callback to known networks.', 'Restrinja uma área de admin ou um callback a redes conhecidas.'),
    signature: 'ipAllow(options: IpAllowOptions): MiddlewareHandler',
    what: l(
      'It parses every entry at creation (<code>10.0.0.0/8</code>, <code>2001:db8::/32</code>, single addresses; IPv4-mapped IPv6 counts as IPv4) and lets through only clients whose IP from <code>clientIp()</code> falls in one of them. Anything else, including an unknown IP, gets <code>403 IP_FORBIDDEN</code>.',
      'Ele lê todas as entradas na criação (<code>10.0.0.0/8</code>, <code>2001:db8::/32</code>, endereços únicos; IPv6 mapeado de IPv4 conta como IPv4) e só deixa passar clientes cujo IP, dado por <code>clientIp()</code>, caia em uma delas. Todo o resto, inclusive IP desconhecido, recebe <code>403 IP_FORBIDDEN</code>.',
    ),
    order: l('Register <code>clientIp()</code> first; without it, <code>ipAllow</code> throws on the request (fail closed, 500).', 'Registre o <code>clientIp()</code> antes; sem ele, o <code>ipAllow</code> lança um erro na requisição (falha fechada, 500).'),
    example: `import { createModule } from '@tupik/core';
import { clientIp, ipAllow } from '@tupik/middleware';

const admin = createModule('/admin')
  .use(clientIp({ trust: 'cloudflare' }))
  .use(ipAllow({ allow: ['203.0.113.0/24', '2001:db8:1::/48'] }))
  .get('/', { access: 'authenticated', handler: () => ({ ok: true }) });`,
    options: [opt('allow', 'readonly string[]', 'Required, non-empty. Addresses or CIDR ranges, IPv4 and IPv6.', 'Obrigatório, não vazio. Endereços ou faixas CIDR, IPv4 e IPv6.')],
    shape: 'interface IpAllowOptions { allow: readonly string[] }',
    errors: [
      l('An empty list, an invalid address or a prefix out of range throws at creation.', 'Uma lista vazia, um endereço inválido ou um prefixo fora da faixa faz a criação lançar um erro.'),
      l('Unknown or unparsable client IP: 403.', 'IP do cliente desconhecido ou ilegível: 403.'),
    ],
    whenNot: l('An IP is not an identity: shared NATs, VPNs and mobile networks change it. Use it as an extra layer next to authentication, never instead of it.', 'Um IP não é identidade: NATs compartilhados, VPNs e redes móveis mudam esse valor. Use-o como camada extra, junto da autenticação, nunca no lugar dela.'),
  },
  {
    name: 'tracing',
    slug: 'tracing',
    title: l('Tracing', 'Tracing'),
    description: l(
      'One OpenTelemetry span per request with HTTP semantics only; your attributes respect the route data classes.',
      'Um span OpenTelemetry por requisição só com a semântica HTTP; seus atributos respeitam as classes de dado da rota.',
    ),
    summary: l('OpenTelemetry span per request, without URL, body or headers.', 'Span OpenTelemetry por requisição, sem URL, corpo nem headers.'),
    lead: l(
      'Trace every request without sending ids, tokens or personal data to the trace backend.',
      'Rastreie cada requisição sem enviar ids, tokens ou dados pessoais para o backend de traces.',
    ),
    signature: 'tracing(options: TracingMiddlewareOptions): MiddlewareHandler',
    what: l(
      'It opens one SERVER span named after the route template (<code>GET /users/:id</code>; unmatched requests use the method only) with <code>http.request.method</code> (unknown methods as <code>_OTHER</code>), <code>http.route</code>, <code>url.scheme</code> and <code>http.response.status_code</code>, plus <code>tenant.id</code> when the <code>tenant</code> middleware verified one. With <code>principal: { salt }</code> it adds <code>user.hash</code>, the SHA-256 of <code>salt:id</code>, never the id. A 5xx or a thrown error sets the ERROR status with <code>error.type</code> only; a thrown 4xx (<code>HttpError</code>, <code>ctx.fail</code>) is recorded as its status. The raw URL, the query string, the body, the request headers and error messages never go into the span. Any object with <code>startSpan</code> works: there is no <code>@opentelemetry/*</code> dependency.',
      'Ele abre um span SERVER com o nome do modelo da rota (<code>GET /users/:id</code>; requisição sem rota usa só o método) com <code>http.request.method</code> (método desconhecido vira <code>_OTHER</code>), <code>http.route</code>, <code>url.scheme</code> e <code>http.response.status_code</code>, mais <code>tenant.id</code> quando o middleware <code>tenant</code> conferiu um. Com <code>principal: { salt }</code> ele acrescenta <code>user.hash</code>, o SHA-256 de <code>salt:id</code>, nunca o id. Um 5xx ou um erro lançado marca o span com status ERROR e só o <code>error.type</code>; um 4xx lançado (<code>HttpError</code>, <code>ctx.fail</code>) é registrado com o próprio status. A URL crua, a query string, o corpo, os headers da requisição e as mensagens de erro nunca entram no span. Qualquer objeto com <code>startSpan</code> serve: não há dependência de <code>@opentelemetry/*</code>.',
    ),
    order: l(
      'Register it first with <code>app.use</code>, so it wraps the other middleware. <code>setTraceAttributes(ctx, attrs)</code> adds your attributes after the shared redaction of <code>@tupik/infra</code> (<code>authorization</code>, <code>cookie</code>, <code>password</code>, <code>token</code>, <code>secret</code>, <code>cpf</code>... plus <code>redact</code>), masks IPs and turns every field classified <code>pii</code>, <code>health</code> or <code>secret</code> in the route schemas into <code>\'[redacted]\'</code>. <code>getTraceparent(ctx)</code> gives the W3C header for outgoing calls.',
      'Registre primeiro com <code>app.use</code>, para envolver os outros middlewares. <code>setTraceAttributes(ctx, attrs)</code> acrescenta os seus atributos depois da redação compartilhada do <code>@tupik/infra</code> (<code>authorization</code>, <code>cookie</code>, <code>password</code>, <code>token</code>, <code>secret</code>, <code>cpf</code>... mais <code>redact</code>), mascara IPs e troca por <code>\'[redacted]\'</code> todo campo classificado como <code>pii</code>, <code>health</code> ou <code>secret</code> nos schemas da rota. <code>getTraceparent(ctx)</code> devolve o header W3C para as chamadas que a aplicação faz a outros serviços.',
    ),
    example: `import { trace } from '@opentelemetry/api';
import { createApp, createModule } from '@tupik/core';
import { getTraceparent, setTraceAttributes, tracing } from '@tupik/middleware';

const app = createApp({ authenticate: (ctx) => findUser(ctx) });
// «first, so it wraps the other middleware|primeiro, para envolver os outros middlewares»
app.use(tracing({ tracer: trace.getTracer('api'), app, principal: { salt: env.TRACE_SALT } }));

app.register(
  createModule('/orders').post('/', {
    access: 'authenticated',
    handler: async (ctx) => {
      const account = await loadAccount(ctx);
      setTraceAttributes(ctx, { 'app.plan': account.plan, 'user.email': account.email }); // «email → '[redacted]'|email → '[redacted]'»
      await fetch('https://billing.example/charge', { method: 'POST', headers: { traceparent: getTraceparent(ctx) ?? '' } });
      return { ok: true };
    },
  }),
);`,
    options: [
      opt('app', '{ routes }', 'Required. Read on the first request: route templates and data classes.', 'Obrigatório. Lido na primeira requisição: modelos de rota e classes de dado.'),
      opt('tracer', 'TracerLike', 'trace.getTracer(...) or any object with startSpan. Without it the middleware only calls next.', 'trace.getTracer(...) ou qualquer objeto com startSpan. Sem ele o middleware só chama o next.'),
      opt('principal', '{ salt, id? }', 'Off. Adds user.hash = SHA-256 of salt:id; id defaults to principal.id.', 'Desligado. Acrescenta user.hash = SHA-256 de salt:id; o id padrão é principal.id.'),
      opt('redact', 'readonly string[]', 'Extra keys redacted from added attributes, on top of DEFAULT_REDACT_KEYS.', 'Chaves extras redigidas dos atributos acrescentados, além de DEFAULT_REDACT_KEYS.'),
      opt('parentContext', '(parent) => Context', 'Without it the incoming traceparent becomes a span link; with it, the real parent.', 'Sem ele, o traceparent recebido vira um link do span; com ele, o pai real.'),
    ],
    shape: 'interface TracingMiddlewareOptions { app; tracer?; principal?; redact?; parentContext? }',
    errors: [
      l('A request that fails schema validation (400) is answered before app middleware runs, so it produces no span, unless the app is created with <code>middlewareFirst: true</code>.', 'Requisição que falha na validação do schema (400) é respondida antes dos middlewares do app, então não gera span, a não ser que o app seja criado com <code>middlewareFirst: true</code>.'),
      l('The incoming <code>traceparent</code> is validated; an invalid one is ignored. To make it the real parent, pass <code>parentContext: (parent) => trace.setSpanContext(context.active(), parent)</code>.', 'O <code>traceparent</code> recebido é validado; um inválido é ignorado. Para torná-lo o pai real, passe <code>parentContext: (parent) => trace.setSpanContext(context.active(), parent)</code>.'),
      l('<code>getTraceparent</code> returns <code>undefined</code> when the tracer gives no <code>spanContext()</code>. A secret read on its own and set as an attribute under a neutral key is not detected: name keys honestly.', '<code>getTraceparent</code> devolve <code>undefined</code> quando o tracer não dá <code>spanContext()</code>. Um segredo gravado como atributo sob uma chave de nome neutro não é detectado: dê nomes honestos às chaves.'),
    ],
    whenNot: l(
      'Skip it when no one reads the traces. For a span around one piece of code (a query, a call), use <code>createRuntimeTracer</code> from <a href="/docs/infra/"><code>@tupik/infra</code></a>.',
      'Dispense quando ninguém lê os traces. Para um span em torno de um trecho (uma consulta, uma chamada), use o <code>createRuntimeTracer</code> do <a href="/docs/infra/"><code>@tupik/infra</code></a>.',
    ),
  },
];

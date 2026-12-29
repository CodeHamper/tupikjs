import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const RATE_LIMIT_CODE = `import {
  DurableObjectRateLimitStore,
  MemoryStore,
  rateLimit,
} from '@tupik/middleware';

// «Choose where the client IP comes from (required): behind Cloudflare...|Escolha de onde vem o IP do cliente (obrigatório): atrás da Cloudflare...»
createModule().use(rateLimit({ windowMs: 60_000, limit: 100, trust: 'cloudflare', store: new MemoryStore() }));

// «...behind your own proxies (2 hops: load balancer + nginx)|...atrás dos seus proxies (2 saltos: balanceador + nginx)»
createModule().use(rateLimit({ windowMs: 60_000, limit: 100, trust: 'proxy', trustedHops: 2 }));

// «Distributed on Workers: exact counters in a Durable Object, sharded by key hash|Distribuído no Workers: contadores exatos num Durable Object, com shards pelo hash da chave»
export { RateLimitDurableObject } from '@tupik/middleware'; // «bind it as RATE_LIMITER in wrangler|ligue como RATE_LIMITER no wrangler»
createModule().use(rateLimit({
  windowMs: 60_000,
  limit: 20,
  keyGenerator: (ctx) => ctx.req.headers.get('x-api-key') ?? undefined, // «undefined = no key|undefined = sem chave»
  onMissingKey: 'reject', // «400 instead of letting it through uncounted|400 em vez de passar sem contar»
  store: new DurableObjectRateLimitStore({ namespace: (env) => (env as Env).RATE_LIMITER, shards: 32 }),
}));

// «Per signed-in user: authenticate runs once here and access reuses it|Por usuário logado: o authenticate roda uma vez aqui e o access reaproveita»
createModule().use(rateLimit({
  windowMs: 60_000,
  limit: 30,
  keyGenerator: async (ctx) => (await ctx.getPrincipal())?.id, // «anonymous: no key (onMissingKey); keep an IP limit too|anônimo: sem chave (onMissingKey); mantenha também um limite por IP»
}));

// 429 → { "code": "RATE_LIMITED", "message": "Too many requests" }
//       ratelimit-limit: 100 · ratelimit-remaining: 0 · ratelimit-reset: 42 · retry-after: 42`;

export const rateLimit: MiddlewareDoc = {
  lead: l(
    'Fixed-window rate limiting per key, with in-memory storage for one process or a store you inject for distributed limits.',
    'Limite de requisições por chave em janela fixa, com storage em memória para um processo ou um store injetado para limites distribuídos.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        '<code>rateLimit(options: RateLimitOptions): MiddlewareHandler</code>. Fixed window per key; <code>windowMs</code> and <code>limit</code> are required (it throws <code>TypeError</code> when <code>windowMs &lt;= 0</code> or <code>limit &lt; 0</code>) and requires an explicit client key: <code>trust: \'cloudflare\'</code>, <code>trust: \'proxy\'</code> (with <code>trustedHops</code>) or <code>keyGenerator</code>; without one it throws at creation. Over the limit it answers <code>429</code> <code>{ code: \'RATE_LIMITED\', message: \'Too many requests\' }</code> without calling <code>next()</code>.',
        '<code>rateLimit(options: RateLimitOptions): MiddlewareHandler</code>. Janela fixa por chave; <code>windowMs</code> e <code>limit</code> são obrigatórios (lança <code>TypeError</code> quando <code>windowMs &lt;= 0</code> ou <code>limit &lt; 0</code>) e exige uma chave de cliente explícita: <code>trust: \'cloudflare\'</code>, <code>trust: \'proxy\'</code> (com <code>trustedHops</code>) ou <code>keyGenerator</code>; sem ela faz a criação lançar um erro. Acima do limite responde <code>429</code> <code>{ code: \'RATE_LIMITED\', message: \'Too many requests\' }</code> sem chamar <code>next()</code>.',
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        'Call <code>.use(rateLimit(...))</code> before the routes it limits, on the app or on one module. To count per API key or tenant, provide <code>keyGenerator</code>. To count per user, return <code>(await ctx.getPrincipal())?.id</code>: the middleware runs before <code>access</code>, and <code>getPrincipal</code> runs the app\'s <code>authenticate</code> once per request, which <code>access</code> then reuses. To share counters across isolates on Workers, use <code>DurableObjectRateLimitStore</code> (exact) or <code>CloudflareRateLimitStore</code> (the Rate Limiting binding, per location); on Node.js or Bun, use <code>RedisRateLimitStore</code> of <code>@tupik/redis</code> or <code>PgRateLimitStore</code> of <code>@tupik/postgres</code>.',
        'Chame <code>.use(rateLimit(...))</code> antes das rotas que ele limita, no app ou em um módulo. Para contar por API key ou tenant, forneça <code>keyGenerator</code>. Para contar por usuário, devolva <code>(await ctx.getPrincipal())?.id</code>: o middleware roda antes do <code>access</code>, e o <code>getPrincipal</code> roda o <code>authenticate</code> do app uma vez por requisição, que o <code>access</code> depois reaproveita. Para compartilhar contadores entre isolates no Workers, use <code>DurableObjectRateLimitStore</code> (exato) ou <code>CloudflareRateLimitStore</code> (o binding Rate Limiting, por localidade); no Node.js ou no Bun, use o <code>RedisRateLimitStore</code> do <code>@tupik/redis</code> ou o <code>PgRateLimitStore</code> do <code>@tupik/postgres</code>.',
      ),
    ),
    section(TITLES.example, code(RATE_LIMIT_CODE, 'rate-limit.ts')),
    section(
      TITLES.api,
      table(
        l('rateLimit options', 'opções do rateLimit'),
        [l('Type', 'Tipo'), l('Shape', 'Formato')],
        [
          [c('RateLimitOptions'), c("{ windowMs: number; limit: number; trust?: 'cloudflare' | 'proxy'; trustedHops?: number; keyGenerator?: (ctx) => string | undefined | Promise<string | undefined>; onMissingKey?: 'allow' | 'reject' | ((ctx) => Response | undefined | Promise<Response | undefined>); store?: RateLimitStore; headers?: boolean }")],
          [
            c('RateLimitStore'),
            l(
              `${c('{ get(key, context?): Awaitable<RateLimitEntry | undefined>; increment(key, windowMs, context?: { env }): Awaitable<RateLimitEntry>; now?(): number }')} (increment must be atomic in a shared store)`,
              `${c('{ get(key, context?): Awaitable<RateLimitEntry | undefined>; increment(key, windowMs, context?: { env }): Awaitable<RateLimitEntry>; now?(): number }')} (increment precisa ser atômico num store compartilhado)`,
            ),
          ],
          [
            c('RateLimitEntry'),
            l(
              `${c('{ count: number; resetAt: number; limited?: boolean }')} (resetAt in epoch milliseconds; limited is set by stores that decide themselves)`,
              `${c('{ count: number; resetAt: number; limited?: boolean }')} (resetAt em milissegundos epoch; limited vem de stores que decidem sozinhos)`,
            ),
          ],
          [
            c('DurableObjectRateLimitStore'),
            l(
              `${c('new DurableObjectRateLimitStore({ namespace, shards?, now? })')} (talks to RateLimitDurableObject; one object per key or a fixed number of shards)`,
              `${c('new DurableObjectRateLimitStore({ namespace, shards?, now? })')} (fala com o RateLimitDurableObject; um objeto por chave ou um número fixo de shards)`,
            ),
          ],
          [
            c('CloudflareRateLimitStore'),
            l(
              `${c('new CloudflareRateLimitStore({ binding, now? })')} (limit and period live in the wrangler config; no ratelimit-remaining)`,
              `${c('new CloudflareRateLimitStore({ binding, now? })')} (limite e período ficam no wrangler; sem ratelimit-remaining)`,
            ),
          ],
          [
            c('MemoryStoreOptions'),
            l(
              `${c('{ now?: () => number; sweepIntervalMs?: number; maxEntries?: number }')} (default: 100 000 keys; when full, a new key answers 429 and no live key is evicted; Infinity removes the cap)`,
              `${c('{ now?: () => number; sweepIntervalMs?: number; maxEntries?: number }')} (padrão: 100 000 chaves; cheio, uma chave nova responde 429 e nenhuma chave viva é removida; Infinity tira o limite)`,
            ),
          ],
        ],
      ),
      list(
        l('Headers: <code>ratelimit-limit</code>, <code>ratelimit-remaining</code>, <code>ratelimit-reset</code> (seconds) and, on 429, <code>retry-after</code>. <code>headers: false</code> disables them.', 'Headers: <code>ratelimit-limit</code>, <code>ratelimit-remaining</code>, <code>ratelimit-reset</code> (segundos) e, no 429, <code>retry-after</code>. <code>headers: false</code> os desativa.'),
        l('<code>resolveClientIp(headers, { trust, trustedHops? })</code>: <code>\'cloudflare\'</code> reads only <code>cf-connecting-ip</code>; <code>\'proxy\'</code> reads <code>x-forwarded-for</code> from the right, <code>trustedHops</code> entries in. It never falls back to another header and returns <code>undefined</code> when the IP is unknown: a missing header, fewer entries than <code>trustedHops</code> or an entry that is not an IP address.', '<code>resolveClientIp(headers, { trust, trustedHops? })</code>: <code>\'cloudflare\'</code> lê só <code>cf-connecting-ip</code>; <code>\'proxy\'</code> lê <code>x-forwarded-for</code> da direita para a esquerda, até a posição <code>trustedHops</code>. Nunca cai em outro header e devolve <code>undefined</code> quando o IP é desconhecido: header ausente, menos entradas do que <code>trustedHops</code> ou uma entrada que não é um endereço IP.'),
        l('Requests without a key are never pooled into one shared bucket: <code>onMissingKey</code> defaults to <code>\'allow\'</code> (continue uncounted); <code>\'reject\'</code> answers <code>400 CLIENT_KEY_MISSING</code>; a callback may answer itself.', 'Requisições sem chave nunca são agrupadas em um contador comum: <code>onMissingKey</code> é <code>\'allow\'</code> por padrão (segue sem contar); <code>\'reject\'</code> responde <code>400 CLIENT_KEY_MISSING</code>; um callback pode responder por conta própria.'),
        l('<code>MemoryStore</code>: a <code>Map</code> with expiration, swept lazily on <code>increment</code> (no timers, safe on Workers). Options <code>now</code>, <code>sweepIntervalMs</code> (default 60 000) and <code>maxEntries</code> (default 100 000; when it is full, a new key answers 429 until a window ends, and no live key is evicted).', '<code>MemoryStore</code>: um <code>Map</code> com expiração, limpo de forma preguiçosa no <code>increment</code> (sem timers, seguro em Workers). Opções <code>now</code>, <code>sweepIntervalMs</code> (padrão 60 000) e <code>maxEntries</code> (padrão 100 000; cheio, uma chave nova responde 429 até uma janela terminar, e nenhuma chave viva é removida).'),
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('It never trusts IP headers by default: pick <code>trust</code> to match your edge. With <code>\'allow\'</code>, a request that bypasses your edge (no trusted IP header) is not counted; use <code>\'reject\'</code> when that path must be closed.', 'Nunca confia em headers de IP por padrão: escolha <code>trust</code> conforme a sua borda. Com <code>\'allow\'</code>, uma requisição que contorna a borda (sem header de IP confiável) não é contada; use <code>\'reject\'</code> quando esse caminho precisar ficar fechado.'),
        l('<code>MemoryStore</code> counts within one process only; replicas and Workers isolates get independent windows.', '<code>MemoryStore</code> conta só dentro de um processo; réplicas e isolates do Workers mantêm janelas independentes.'),
        l(
          'A custom shared store must make <code>increment</code> one atomic step: it counts the hit and returns the window with it, and the hit that opens a window counts as 1. Built from <code>get</code> and a later write, two requests that read the same entry lose a hit, and at the end of a window both open a new one, so more than <code>limit</code> requests get through. Use the atomic primitive of the backend (<code>INCR</code> with <code>PEXPIRE</code> in one script, <code>INSERT ... ON CONFLICT DO UPDATE ... RETURNING</code>, a Durable Object) or a compare-and-set on <code>resetAt</code>, and run <code>rateLimitStoreContract</code> of <code>@tupik/testing</code> against it.',
          'Um store compartilhado próprio precisa fazer do <code>increment</code> um passo atômico: ele conta o hit e devolve a janela já com ele, e o hit que abre uma janela conta como 1. Montado com <code>get</code> e uma escrita depois, duas requisições que leem a mesma entrada perdem um hit, e na virada da janela as duas abrem uma nova, então passam mais de <code>limit</code> requisições. Use a primitiva atômica do backend (<code>INCR</code> com <code>PEXPIRE</code> num script, <code>INSERT ... ON CONFLICT DO UPDATE ... RETURNING</code>, um Durable Object) ou um compare-and-set em <code>resetAt</code>, e rode o <code>rateLimitStoreContract</code> do <code>@tupik/testing</code> contra ele.',
        ),
        l('The 429 response is produced by the middleware, so later <code>onSend</code> hooks still run but engine error handling does not.', 'A resposta 429 é produzida pelo middleware, então hooks <code>onSend</code> posteriores ainda rodam, mas o tratamento de erro do engine não.'),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        'Do not use it as authentication or as a hard quota on money-moving endpoints; a fixed window still allows a burst at the boundary. For multiple processes without a shared store, add the store first or rate-limit at the edge.',
        'Não use como autenticação nem como cota rígida em endpoints que movem dinheiro; uma janela fixa ainda permite um pico na virada da janela. Para múltiplos processos sem store compartilhado, adicione o store antes ou limite na borda.',
      ),
    ),
  ],
};

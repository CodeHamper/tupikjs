import { l } from '../i18n';
import type { PackageLanding } from './types';
import { REPO_URL } from '../site';

const usage = `import { getClientIp, rateLimit, session, webhookSignature } from '@tupik/middleware';
import { fromIoredis, RedisRateLimitStore, RedisSessionStore, RedisTtlStore } from '@tupik/redis';
import { Redis } from 'ioredis';

const redis = new Redis(process.env.REDIS_URL, { commandTimeout: 500, maxRetriesPerRequest: 1 });
const client = fromIoredis(redis);

const limit = rateLimit({
  windowMs: 60_000,
  limit: 100, // for the whole app, not per instance
  keyGenerator: getClientIp,
  store: new RedisRateLimitStore({ client }),
});

// a logout reaches every instance at once
const sessions = session({ store: new RedisSessionStore({ client }) });

const signed = webhookSignature({
  preset: 'github',
  secret: process.env.GITHUB_WEBHOOK_SECRET,
  store: new RedisTtlStore({ client }), // a repeated delivery runs once
});

const hooks = createModule('/webhooks/github').use(limit).use(signed).post('/', {
  access: 'public',
  handler: (ctx) => enqueue(ctx.body),
});`;

export const redis: PackageLanding = {
  slug: 'redis',
  name: '@tupik/redis',
  icon: 'gauge',
  tagline: l('Rate limits, sessions and webhook deliveries in Redis.', 'Rate limit, sessões e entregas de webhook no Redis.'),
  title: l('Several instances, ', 'Várias instâncias, '),
  accent: l('one limit.', 'um só limite.'),
  lead: l(
    'With a memory store, three instances with a limit of 100 let 300 requests through. These stores keep the counters, the sessions, the webhook deliveries and the idempotency keys in Redis, so the whole app shares them.',
    'Com um store em memória, três instâncias com limite de 100 deixam passar 300 requisições. Estes stores guardam os contadores, as sessões, as entregas de webhook e as chaves de idempotência no Redis, e o app inteiro os compartilha.',
  ),
  description: l(
    'Redis stores for the Tupik middlewares: exact rate limits, sessions, webhook deduplication and idempotency keys shared by every instance, with ioredis, node-redis or the Redis client of Bun.',
    'Stores Redis para os middlewares do Tupik: rate limit exato, sessões, dedup de webhooks e chaves de idempotência compartilhados por todas as instâncias, com ioredis, node-redis ou o cliente Redis do Bun.',
  ),
  install: 'npm i @tupik/redis',
  docs: { label: l('Read the README', 'Ler o README'), href: `${REPO_URL}/tree/main/packages/redis#readme` },
  links: [{ label: l('API reference', 'Referência da API'), href: '/docs/api/#redis' }],
  facts: [
    { value: l('3', '3'), label: l('stores: rate limit, session and TTL', 'stores: rate limit, sessão e TTL') },
    { value: l('0', '0'), label: l('runtime dependencies: you bring the client', 'dependências de runtime: você traz o cliente') },
    { value: l('1', '1'), label: l('round trip per store call', 'ida ao servidor por chamada do store') },
    { value: l('6.2 and 8', '6.2 e 8'), label: l('Redis versions tested in CI', 'versões do Redis testadas no CI') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What it does', 'O que ele faz'),
      title: l('Short-lived state, outside your database', 'Estado de vida curta, fora do seu banco'),
    },
    items: [
      {
        id: 'counters',
        icon: 'gauge',
        wide: true,
        title: l('Exact counters', 'Contadores exatos'),
        text: l(
          'Counting a hit and opening its window are one script on the server, so no hit is lost between instances. Tested with 10,000 concurrent hits over 10 connections.',
          'Contar um acesso e abrir a janela dele são um script só no servidor, então nenhum acesso se perde entre instâncias. Testado com 10.000 acessos simultâneos em 10 conexões.',
        ),
      },
      {
        id: 'sessions',
        icon: 'lock',
        title: l('Logout everywhere, at once', 'Logout em todo lugar, na hora'),
        text: l('An index per user finds every session without a scan. A logout is one script: no request that was running brings the session back.', 'Um índice por usuário acha todas as sessões sem varredura. O logout é um script só: nenhuma requisição em andamento traz a sessão de volta.'),
      },
      {
        id: 'deliveries',
        icon: 'shield-check',
        title: l('A delivery runs once', 'Uma entrega roda uma vez'),
        text: l('Of the repeats a provider sends at the same time, one runs the handler, whichever instance they reach.', 'Das repetições que um provedor envia ao mesmo tempo, uma roda o handler, em qualquer instância.'),
      },
      {
        id: 'expiry',
        icon: 'clock',
        title: l('Nothing to clean up', 'Nada para limpar'),
        text: l('Every key has an expiry, and Redis removes it. There is no table, no migration and no scheduled job.', 'Toda chave tem expiração, e o Redis a remove. Não há tabela, migration nem tarefa agendada.'),
      },
      {
        id: 'client',
        icon: 'plug',
        title: l('Your client', 'O seu cliente'),
        text: l('`fromIoredis` and `fromNodeRedis` wrap the client you have; any other needs one function. The package never opens a connection.', '`fromIoredis` e `fromNodeRedis` envolvem o cliente que você já tem; qualquer outro precisa de uma função. O pacote nunca abre uma conexão.'),
      },
      {
        id: 'payments',
        icon: 'database',
        title: l('Payments go elsewhere', 'Pagamento fica em outro lugar'),
        text: l('Redis can lose a key on a failover or an eviction. For money, use `onceInTransaction` of `@tupik/postgres`.', 'O Redis pode perder uma chave num failover ou numa remoção por falta de memória. Para dinheiro, use o `onceInTransaction` do `@tupik/postgres`.'),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Change the store, keep the middleware', 'Troque o store, mantenha o middleware'),
    },
    points: [
      l('One client per process, shared by the stores.', 'Um cliente por processo, compartilhado pelos stores.'),
      l('With Redis down, a limited route answers 500 instead of letting requests through uncounted.', 'Com o Redis fora do ar, uma rota limitada responde 500 em vez de deixar passar requisições sem contar.'),
      l('Use a server with `noeviction` for these keys, apart from your cache.', 'Use um servidor com `noeviction` para estas chaves, separado do seu cache.'),
    ],
    code: usage,
    label: 'hooks.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('Which store to use', 'Qual store usar'),
      lead: l('PostgreSQL is `@tupik/postgres`; the other stores are in `@tupik/middleware`.', 'O PostgreSQL é o `@tupik/postgres`; os outros stores ficam no `@tupik/middleware`.'),
    },
    columns: ['Redis', 'PostgreSQL', 'Durable Object', 'Memory'],
    rows: [
      { feature: l('Shared by several instances', 'Compartilhado por várias instâncias'), cells: [true, true, true, false] },
      { feature: l('Exact rate limit', 'Rate limit exato'), cells: [true, true, true, l('per process', 'por processo')] },
      { feature: l('No write to your database per request', 'Sem escrita no seu banco por requisição'), cells: [true, false, true, true] },
      { feature: l('Webhook and idempotency store', 'Store de webhook e idempotência'), cells: [true, true, l('use D1', 'use o D1'), true] },
      { feature: l('Fit for the keys of payments', 'Serve para as chaves de pagamento'), cells: [false, true, l('use D1', 'use o D1'), false] },
      { feature: l('Session store', 'Store de sessão'), cells: [true, true, l('use D1', 'use o D1'), true] },
    ],
  },
  cta: {
    title: l('Share the limit', 'Compartilhe o limite'),
    lead: l('Wrap your client, pass the store to the middleware and add instances.', 'Envolva o seu cliente, passe o store ao middleware e adicione instâncias.'),
  },
};

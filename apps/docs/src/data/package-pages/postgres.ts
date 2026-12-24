import { l } from '../i18n';
import type { PackageLanding } from './types';
import { REPO_URL } from '../site';

const usage = `import { idempotency, session } from '@tupik/middleware';
import { PgSessionStore, PgTtlStore } from '@tupik/postgres';
import { Pool } from 'pg';

// migration, once: PgSessionStore.schema() and PgTtlStore.schema()
const client = new Pool({ connectionString: process.env.DATABASE_URL });

const sessions = session<{ cart: string[] }>({ store: new PgSessionStore({ client }) });

const once = idempotency({
  store: new PgTtlStore({ client }),
  principal: async (ctx) => (await ctx.getPrincipal())?.id,
});

const orders = createModule('/orders').use(sessions).use(once).post('/', {
  access: 'authenticated',
  handler: (ctx) => createOrder(ctx.body), // once per key, on any instance
});`;

export const postgres: PackageLanding = {
  slug: 'postgres',
  name: '@tupik/postgres',
  icon: 'database',
  tagline: l('Sessions, idempotency keys and rate limits in PostgreSQL.', 'Sessões, chaves de idempotência e rate limit no PostgreSQL.'),
  title: l('Several instances, ', 'Várias instâncias, '),
  accent: l('one set of records.', 'os mesmos registros.'),
  lead: l(
    'A memory store works for one process. These stores keep sessions, idempotency keys, webhook deliveries and rate limits in the PostgreSQL you already run, so every instance of the app sees the same ones.',
    'Um store em memória serve para um processo. Estes stores guardam sessões, chaves de idempotência, entregas de webhook e rate limit no PostgreSQL que você já usa, e todas as instâncias do app veem os mesmos dados.',
  ),
  description: l(
    'PostgreSQL stores for the Tupik middlewares: sessions, idempotency, webhook deduplication and rate limits shared by every instance, with pg, postgres.js, Bun SQL or Hyperdrive.',
    'Stores PostgreSQL para os middlewares do Tupik: sessões, idempotência, dedup de webhooks e rate limit compartilhados por todas as instâncias, com pg, postgres.js, Bun SQL ou Hyperdrive.',
  ),
  install: 'npm i @tupik/postgres',
  docs: { label: l('Read the README', 'Ler o README'), href: `${REPO_URL}/tree/main/packages/postgres#readme` },
  links: [{ label: l('API reference', 'Referência da API'), href: '/docs/api/#postgres' }],
  facts: [
    { value: l('3', '3'), label: l('stores: TTL, sessions and rate limit', 'stores: TTL, sessões e rate limit') },
    { value: l('0', '0'), label: l('runtime dependencies: you bring the driver', 'dependências de runtime: você traz o driver') },
    { value: l('1', '1'), label: l('SQL statement per store call', 'instrução SQL por chamada do store') },
    { value: l('15 and 19', '15 e 19'), label: l('PostgreSQL versions tested in CI', 'versões do PostgreSQL testadas no CI') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What it does', 'O que ele faz'),
      title: l('The guarantees stay with several instances', 'As garantias continuam com várias instâncias'),
    },
    items: [
      {
        id: 'atomic',
        icon: 'lock',
        wide: true,
        title: l('One winner per key', 'Um vencedor por chave'),
        text: l(
          'Of any number of concurrent requests with the same `Idempotency-Key`, one runs the handler. The check and the write are a single statement, tested with 40 callers over 20 connections.',
          'De qualquer número de requisições simultâneas com a mesma `Idempotency-Key`, uma roda o handler. A checagem e a escrita são uma instrução só, testada com 40 chamadas em 20 conexões.',
        ),
      },
      {
        id: 'once',
        icon: 'shield-check',
        wide: true,
        title: l('The key commits with your data', 'A chave entra no mesmo commit dos seus dados'),
        text: l(
          '`onceInTransaction` runs an operation inside your transaction and stores the key and the result with it. A crash leaves all of it or nothing, and a retry gets the first result. Tested with 100 operations, 5 clients each and injected failures: 100 effects.',
          'O `onceInTransaction` roda uma operação dentro da sua transação e guarda a chave e o resultado junto. Uma queda deixa tudo ou nada, e uma nova tentativa recebe o primeiro resultado. Testado com 100 operações, 5 clientes em cada e falhas injetadas: 100 efeitos.',
        ),
      },
      {
        id: 'sessions',
        icon: 'user-lock',
        title: l('Logout everywhere, at once', 'Logout em todo lugar, na hora'),
        text: l('`revokeAll()` is one `DELETE` by user. A request that was already running cannot write the session back.', '`revokeAll()` é um `DELETE` por usuário. Uma requisição que já estava rodando não consegue regravar a sessão.'),
      },
      {
        id: 'limits',
        icon: 'gauge',
        title: l('Exact counters', 'Contadores exatos'),
        text: l('Each hit counts, whichever instance it reaches. It costs one write to the database per request.', 'Cada acesso conta, em qualquer instância. Custa uma escrita no banco por requisição.'),
      },
      {
        id: 'driver',
        icon: 'plug',
        title: l('Your driver', 'O seu driver'),
        text: l('`pg` and PGlite work as they are; `postgres` and Bun SQL through `fromPostgresJs`. The package never opens a connection.', '`pg` e PGlite funcionam como são; `postgres` e Bun SQL, com o `fromPostgresJs`. O pacote nunca abre uma conexão.'),
      },
      {
        id: 'schema',
        icon: 'file-code',
        title: l('Your migrations', 'As suas migrations'),
        text: l('`schema()` returns the SQL for the tool you already use. The app needs no permission to create tables.', '`schema()` devolve o SQL para a ferramenta que você já usa. O app não precisa de permissão para criar tabelas.'),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Change the store, keep the middleware', 'Troque o store, mantenha o middleware'),
    },
    points: [
      l('One pool per process on Node.js and Bun.', 'Um pool por processo no Node.js e no Bun.'),
      l('On Workers, `perRequest` opens one client per request over Hyperdrive (tried with its local emulation).', 'No Workers, o `perRequest` abre um cliente por requisição sobre o Hyperdrive (testado com a emulação local).'),
      l('`purgeExpired()` deletes expired rows in batches, on your schedule.', 'O `purgeExpired()` apaga linhas vencidas em lotes, quando você agendar.'),
    ],
    code: usage,
    label: 'orders.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('Which store to use', 'Qual store usar'),
      lead: l('The Redis stores are in `@tupik/redis`, the others in `@tupik/middleware`.', 'Os stores do Redis ficam no `@tupik/redis`; os outros, no `@tupik/middleware`.'),
    },
    columns: ['PostgreSQL', 'D1', 'Redis', 'Workers KV', 'Memory'],
    rows: [
      { feature: l('Shared by several instances', 'Compartilhado por várias instâncias'), cells: [true, true, true, true, false] },
      { feature: l('One winner for concurrent requests', 'Um vencedor em requisições simultâneas'), cells: [true, true, true, false, true] },
      { feature: l('Key and data in one transaction', 'Chave e dados na mesma transação'), cells: [l('onceInTransaction', 'onceInTransaction'), l('onceInBatch', 'onceInBatch'), false, false, false] },
      { feature: l('Immediate logout', 'Logout imediato'), cells: [true, true, l('a failover can lose the last ones', 'um failover pode perder os últimos'), l('about a minute', 'cerca de um minuto'), true] },
      { feature: l('Survives a restart', 'Sobrevive a um reinício'), cells: [true, true, l('with persistence', 'com persistência'), true, false] },
      { feature: l('Rate limit store', 'Store de rate limit'), cells: [true, l('use a Durable Object', 'use um Durable Object'), true, false, true] },
    ],
  },
  cta: {
    title: l('Run a second instance', 'Suba uma segunda instância'),
    lead: l('Create the tables, pass the stores to the middlewares and add instances.', 'Crie as tabelas, passe os stores aos middlewares e adicione instâncias.'),
  },
};

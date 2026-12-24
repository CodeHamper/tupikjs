# @tupik/redis

Redis stores for the middlewares of **Tupik**: rate limits, sessions, webhook deliveries and idempotency keys that every
instance of the app shares. You bring the client; the package has no runtime dependencies and never opens a connection.

The version is `0.x`: a minor may change the API.

## Install

```bash
npm install @tupik/redis @tupik/middleware ioredis
```

`ioredis` is one option. Any client below works:

| Client | How to pass it |
| --- | --- |
| `ioredis` | `fromIoredis(redis)` |
| `redis` (node-redis), connected | `fromNodeRedis(client)` |
| Bun `RedisClient` | `{ command: ([name, ...args]) => redis.send(name, args) }` |
| Another client | an object with `command(args: string[])` that resolves to the reply, `args[0]` being the name of the command |

## Rate limit

```ts
import { createApp, createModule } from '@tupik/core';
import { clientIp, getClientIp, rateLimit } from '@tupik/middleware';
import { fromIoredis, RedisRateLimitStore } from '@tupik/redis';
import { Redis } from 'ioredis';

const redis = new Redis(process.env.REDIS_URL!, { commandTimeout: 500, maxRetriesPerRequest: 1 });
redis.on('error', (error) => console.error('Redis connection failed:', error.message));

const api = createModule('/api')
  .use(clientIp({ trust: 'proxy' }))
  .use(rateLimit({ windowMs: 60_000, limit: 100, keyGenerator: getClientIp, store: new RedisRateLimitStore({ client: fromIoredis(redis) }) }))
  .get('/ping', { access: 'public', handler: () => ({ pong: true }) });

export const app = createApp().register(api);
```

With `redis`:

```ts
import { fromNodeRedis, RedisRateLimitStore } from '@tupik/redis';
import { createClient } from 'redis';

const client = createClient({ url: process.env.REDIS_URL!, disableOfflineQueue: true });
client.on('error', (error) => console.error('Redis connection failed:', error.message));
await client.connect();

const store = new RedisRateLimitStore({ client: fromNodeRedis(client) });
```

**When Redis is down**, the store throws and the request answers `500`: the limiter does not let requests through
uncounted. The options above make that quick. Without them both clients keep commands in a queue while they reconnect,
and the requests wait with them.

## Webhook deliveries and idempotency keys

```ts
import { webhookSignature } from '@tupik/middleware';
import { fromIoredis, RedisTtlStore } from '@tupik/redis';

const store = new RedisTtlStore({ client: fromIoredis(redis) });
const github = webhookSignature({ preset: 'github', secret: process.env.GITHUB_WEBHOOK_SECRET!, store });
```

The same store works in `idempotency({ store, principal })`, but Redis can forget a key before its time:

- **Eviction.** With a `maxmemory-policy` other than `noeviction`, a full server drops keys. Give these keys a server (not
  just a database number) with `noeviction`, apart from a cache.
- **Restart.** Without persistence the keys are gone. With `appendfsync everysec` the last second can be.
- **Failover.** Replication is asynchronous: a replica that takes over may not have the last keys.

After any of these, a repeat runs the handler again. That is acceptable for a rate limit and for a handler that can
repeat. **For payments use PostgreSQL**: `PgTtlStore`, or `onceInTransaction`, which commits the key with your data
(both in [`@tupik/postgres`](../postgres)).

## Sessions

```ts
import { session } from '@tupik/middleware';
import { fromIoredis, RedisSessionStore } from '@tupik/redis';

const sessions = session<{ cart: string[] }>({ store: new RedisSessionStore({ client: fromIoredis(redis) }) });
```

A logout, `revokeAll()` and `revokeUser()` take effect at once in every instance, and a request that was already running
cannot bring the session back. Pass `userId` to `create()`: the store keeps an index of the sessions of each user, and
finds them without a scan of the server.

- **Use a server with `noeviction`**, apart from a cache. An evicted session is a sign-out. An evicted index is worse: its
  sessions keep working and `revokeAll()` no longer finds them.
- **Restart and failover.** Without persistence a restart signs everyone out. Replication is asynchronous: a replica that
  takes over may miss the last writes, a logout among them. When a logout must survive that, use `PgSessionStore`.
- **Cluster.** A session and the index of its user change in one script, so their keys must be in one slot. The default
  prefix, `tupik:{sess}:`, has a hash tag for that, and puts all sessions on one node. A `prefix` of your own needs a tag
  too (`shop:{sess}:`); without one a cluster refuses the scripts. A single server does not care.
- `expiresAt` is computed by the app and compared with the clock of the server: keep both in sync (NTP).

## One client per request

`client` can be a function of the `env` of the request, for platforms that hand out bindings there. This one reaches
Redis over HTTP, for a service that takes a command as a JSON array and answers `{ result }` or `{ error }`:

```ts
import { RedisRateLimitStore } from '@tupik/redis';

interface Env {
  REDIS_REST_URL: string;
  REDIS_REST_TOKEN: string;
}

const store = new RedisRateLimitStore({
  client: (env) => {
    const { REDIS_REST_URL, REDIS_REST_TOKEN } = env as Env;
    return {
      command: async (args) => {
        const response = await fetch(REDIS_REST_URL, {
          method: 'POST',
          headers: { authorization: `Bearer ${REDIS_REST_TOKEN}` },
          body: JSON.stringify(args),
        });
        const reply = (await response.json()) as { result?: unknown; error?: string };
        if (reply.error !== undefined) throw new Error(`Redis: ${reply.error}`);
        return reply.result;
      },
    };
  },
});
```

Such a service must run `EVAL`. On Workers, `DurableObjectRateLimitStore` and `D1TtlStore` of `@tupik/middleware` need no
other service.

## What each store does

| Store | For | Keys | Guarantee |
| --- | --- | --- | --- |
| `RedisRateLimitStore` | `rateLimit` | a hash per key, `tupik:rl:` | Every hit counts, one fixed window per key, one round trip per hit |
| `RedisSessionStore` | `session` | a hash per session and a sorted set per user, `tupik:{sess}:` | Revocation is immediate; a renewal changes only the expiry; no write brings back a deleted session; a rotation is one step |
| `RedisTtlStore` | `webhookSignature`, `idempotency` | a string per key, `tupik:kv:` | One of any number of concurrent requests takes an absent key; an attempt finishes only its own entry |

- Every key has an expiry, so there is nothing to clean up. The index of a user expires with the last of their sessions,
  and drops expired ones on each write.
- Each method is one command or one script (`EVAL`). The role of the app needs `GET`, `SET`, `DEL`, `HMGET`, `HINCRBY`,
  `HGET`, `HSET`, `PEXPIREAT`, `TIME` and `EVAL`; for sessions also `EXISTS`, `RENAME`, `ZADD`, `ZREM`, `ZRANGE`,
  `ZREVRANGE` and `ZREMRANGEBYSCORE`.
- The scripts of `RedisSessionStore` read from the session the key of the index of its user, and from the index the keys
  of the sessions. A service that refuses scripts with keys not listed in the call cannot run them.
- `prefix` replaces the start of the keys: `new RedisTtlStore({ client, prefix: 'shop:hooks:' })`. Two apps on one server
  need different ones.
- Expiry follows the clock of the server. The `ratelimit-reset` header compares it with the clock of the app: keep both
  in sync (NTP).
- A client that sends a command again after a lost connection (`ioredis` does by default) can count one hit twice.
- Read from the primary: a replica may be behind.

The stores log nothing and pass the errors of the client on. TLS, credentials and timeouts belong to the client you
create.

## Tested with

The contract suites of [`@tupik/testing`](../testing) (`ttlStoreContract`, `sessionStoreContract`,
`rateLimitStoreContract`) run in CI on Redis 6.2 and 8 with `ioredis`, `redis` (protocols 2 and 3) and the Redis client of
Bun, with races over 10 connections. Outside CI, the same suites passed once on a Redis Cluster of three nodes (8.2,
`ioredis`). Sentinel, Valkey and services over HTTP were not tried.

## API

| Export | Description |
| --- | --- |
| `new RedisRateLimitStore({ client, prefix? })` | `RateLimitStore`: `get`, `increment` |
| `new RedisSessionStore({ client, prefix? })` | `SessionStore`: `get`, `set`, `delete`, `destroy`, `deleteByUser`, `touch`, `extend`, `rotate` |
| `new RedisTtlStore({ client, prefix? })` | `TtlStore`: `get`, `add`, `set`, `delete`, `setIf`, `deleteIf` |
| `fromIoredis(redis)` | A client over `ioredis` |
| `fromNodeRedis(client)` | A client over `redis` |
| `RedisCommands`, `RedisSource`, `RedisStoreOptions`, `IoredisLike`, `NodeRedisLike` | Types |

## License

MIT

# @tupik/redis

## 0.2.1

### Patch Changes

- 42e8699: Tests only: the expiry cases no longer depend on one-second windows. The published code does not change.

## 0.2.0

### Minor Changes

- ebcba03: `RedisSessionStore`: sessions in Redis, shared by every instance of the app.
  
  - `revokeAll()` and `revokeUser()` use an index per user, never a scan, and every write is one script: an update, a
    renewal or a rotation cannot bring back a session that another request deleted.
  - It needs a server with `noeviction`. In a Redis Cluster the prefix needs a hash tag; the default one,
    `tupik:{sess}:`, has it.

## 0.1.0

### Minor Changes

- 008fe0b: New package: Redis stores for the middlewares, shared by every instance of the app.
  
  - `RedisRateLimitStore` for `rateLimit`: exact fixed-window counters in one round trip per request.
  - `RedisTtlStore` for `webhookSignature` and `idempotency`: one of any number of concurrent requests takes a key, and an
    attempt finishes only its own entry.
  - You bring the client: `ioredis` through `fromIoredis`, `redis` through `fromNodeRedis`, or any object with
    `command(args)`.

# @tupik/redis

## 0.1.0

### Minor Changes

- 008fe0b: New package: Redis stores for the middlewares, shared by every instance of the app.
  
  - `RedisRateLimitStore` for `rateLimit`: exact fixed-window counters in one round trip per request.
  - `RedisTtlStore` for `webhookSignature` and `idempotency`: one of any number of concurrent requests takes a key, and an
    attempt finishes only its own entry.
  - You bring the client: `ioredis` through `fromIoredis`, `redis` through `fromNodeRedis`, or any object with
    `command(args)`.

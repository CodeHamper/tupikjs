import type { RateLimitEntry, RateLimitStore, StoreContext } from '@tupik/middleware';
import { RedisKeys, wholeMs } from './keys.js';
import type { RedisStoreOptions } from './keys.js';

/**
 * The window is a hash: `n` hits, ending at `at`. The end is stored, and not read back from the TTL, so that every hit
 * answers the same one. It comes from the clock of the server.
 */
const HIT = `local n = redis.call('HINCRBY', KEYS[1], 'n', 1)
local at = redis.call('HGET', KEYS[1], 'at')
if not at then
  local time = redis.call('TIME')
  at = string.format('%.0f', time[1] * 1000 + math.floor(time[2] / 1000) + ARGV[1])
  redis.call('HSET', KEYS[1], 'at', at)
  redis.call('PEXPIREAT', KEYS[1], at)
end
return {n, at}`;

function toEntry(reply: unknown): RateLimitEntry | undefined {
  const [count, resetAt] = Array.isArray(reply) ? (reply as unknown[]) : [];
  if (count === undefined || count === null || resetAt === undefined || resetAt === null) return undefined;
  return { count: Number(count), resetAt: Number(resetAt) };
}

/** `RateLimitStore` for `rateLimit`: exact fixed-window counters shared by every instance, one round trip per hit. */
export class RedisRateLimitStore extends RedisKeys implements RateLimitStore {
  constructor(options: RedisStoreOptions) {
    super(options, 'tupik:rl:', 'RedisRateLimitStore');
  }

  async get(key: string, context?: StoreContext): Promise<RateLimitEntry | undefined> {
    return toEntry(await this.run(context, 'HMGET', key, 'n', 'at'));
  }

  async increment(key: string, windowMs: number, context?: StoreContext): Promise<RateLimitEntry> {
    const entry = toEntry(await this.script(context, HIT, key, wholeMs(windowMs)));
    if (entry === undefined) throw new Error('RedisRateLimitStore: the server returned no counter');
    return entry;
  }
}

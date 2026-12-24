import type { StoreContext, TtlStore } from '@tupik/middleware';
import { RedisKeys, wholeMs } from './keys.js';
import type { RedisStoreOptions } from './keys.js';

const SET_IF = `if redis.call('GET', KEYS[1]) == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
  return 1
end
return 0`;

const DELETE_IF = `if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0`;

/**
 * `TtlStore` for `webhookSignature` and `idempotency`. `add` is `SET NX`, `setIf` and `deleteIf` are scripts, so each
 * is one atomic step. Redis removes expired entries itself.
 *
 * An entry lives as long as Redis keeps it: an eviction, a restart without persistence or a failover can lose one, and
 * its repeat then runs the handler again.
 */
export class RedisTtlStore extends RedisKeys implements TtlStore {
  constructor(options: RedisStoreOptions) {
    super(options, 'tupik:kv:', 'RedisTtlStore');
  }

  async get(key: string, context?: StoreContext): Promise<unknown> {
    const text = await this.run(context, 'GET', key);
    if (text === null || text === undefined) return undefined;
    try {
      return JSON.parse(String(text));
    } catch {
      return undefined;
    }
  }

  async add(key: string, value: unknown, ttlMs: number, context?: StoreContext): Promise<boolean> {
    const reply = await this.run(context, 'SET', key, JSON.stringify(value), 'NX', 'PX', wholeMs(ttlMs));
    return reply !== null && reply !== undefined;
  }

  async set(key: string, value: unknown, ttlMs: number, context?: StoreContext): Promise<void> {
    await this.run(context, 'SET', key, JSON.stringify(value), 'PX', wholeMs(ttlMs));
  }

  async delete(key: string, context?: StoreContext): Promise<void> {
    await this.run(context, 'DEL', key);
  }

  async setIf(key: string, expected: unknown, value: unknown, ttlMs: number, context?: StoreContext): Promise<boolean> {
    return Number(await this.script(context, SET_IF, key, JSON.stringify(expected), JSON.stringify(value), wholeMs(ttlMs))) === 1;
  }

  async deleteIf(key: string, expected: unknown, context?: StoreContext): Promise<boolean> {
    return Number(await this.script(context, DELETE_IF, key, JSON.stringify(expected))) === 1;
  }
}

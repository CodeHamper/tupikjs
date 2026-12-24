import type { SessionRecord, SessionStore, StoreContext } from '@tupik/middleware';
import { RedisKeys } from './keys.js';
import type { RedisStoreOptions } from './keys.js';

/**
 * A session is a hash: `r` the record as JSON, `at` its expiry, `line` its lineage and `index` the key of the index of
 * its user. An index is a sorted set of the keys of the sessions, each with its expiry as the score. The scripts keep
 * the two in step and put an expiry on both: that of an index is the one of its last session.
 */
const UNLINK = `local function unlink(key)
  local index = redis.call('HGET', key, 'index')
  if index then redis.call('ZREM', index, key) end
end
`;

/** Entries of sessions that expired leave the index here, so one that is in use does not grow without end. */
const LINK = `local function link(index, key, at)
  local time = redis.call('TIME')
  redis.call('ZREMRANGEBYSCORE', index, '-inf', string.format('%.0f', time[1] * 1000 + math.floor(time[2] / 1000)))
  redis.call('ZADD', index, at, key)
  redis.call('PEXPIREAT', index, redis.call('ZREVRANGE', index, 0, 0, 'WITHSCORES')[2])
end
`;

/** KEYS: the session, and the index when it has a user. ARGV: record, expiry, lineage, and 1 to write only over a live one. */
const SAVE = `${UNLINK}${LINK}if ARGV[4] == '1' and redis.call('EXISTS', KEYS[1]) == 0 then return 0 end
unlink(KEYS[1])
redis.call('DEL', KEYS[1])
redis.call('HSET', KEYS[1], 'r', ARGV[1], 'at', ARGV[2], 'line', ARGV[3])
if KEYS[2] then
  redis.call('HSET', KEYS[1], 'index', KEYS[2])
  link(KEYS[2], KEYS[1], ARGV[2])
end
redis.call('PEXPIREAT', KEYS[1], ARGV[2])
return 1`;

const EXTEND = `${LINK}if redis.call('EXISTS', KEYS[1]) == 0 then return 0 end
redis.call('HSET', KEYS[1], 'at', ARGV[1])
local index = redis.call('HGET', KEYS[1], 'index')
if index then link(index, KEYS[1], ARGV[1]) end
redis.call('PEXPIREAT', KEYS[1], ARGV[1])
return 1`;

/** `RENAME` keeps the expiry. */
const ROTATE = `${UNLINK}local found = redis.call('HMGET', KEYS[1], 'r', 'at', 'index')
if not found[1] then return {} end
unlink(KEYS[1])
unlink(KEYS[2])
redis.call('RENAME', KEYS[1], KEYS[2])
if found[3] then redis.call('ZADD', found[3], found[2], KEYS[2]) end
return {found[1], found[2]}`;

const DELETE = `${UNLINK}unlink(KEYS[1])
return redis.call('DEL', KEYS[1])`;

/** KEYS: the session and the index of its user. ARGV: the lineage. */
const DESTROY = `${UNLINK}unlink(KEYS[1])
redis.call('DEL', KEYS[1])
for _, key in ipairs(redis.call('ZRANGE', KEYS[2], 0, -1)) do
  if redis.call('HGET', key, 'line') == ARGV[1] then
    redis.call('ZREM', KEYS[2], key)
    redis.call('DEL', key)
  end
end
return 1`;

const DELETE_BY_USER = `local count = 0
for _, key in ipairs(redis.call('ZRANGE', KEYS[1], 0, -1)) do
  count = count + redis.call('DEL', key)
end
redis.call('DEL', KEYS[1])
return count`;

function toRecord(reply: unknown): SessionRecord | undefined {
  const [text, at] = Array.isArray(reply) ? (reply as unknown[]) : [];
  if (text === undefined || text === null || at === undefined || at === null) return undefined;
  try {
    // `extend` moves only the field, so the expiry of the record is the one of the field.
    return { ...(JSON.parse(String(text)) as SessionRecord), expiresAt: Number(at) };
  } catch {
    return undefined;
  }
}

/** `PEXPIREAT` takes whole milliseconds. */
const instant = (at: number): string => String(Math.ceil(at));
const sessionKey = (key: string): string => `s:${key}`;
const indexKey = (userId: string): string => `u:${userId}`;

/**
 * `SessionStore` for `session`, with an index per user. Each write is one script, so it is atomic: it never brings back
 * a session that another request deleted, and revocation is immediate. Redis removes expired sessions itself.
 *
 * A script touches the session and the index of its user, so in a cluster every key has to be in one slot: the prefix
 * needs a hash tag, as the default one has. Eviction must be off: without its index, a session escapes `deleteByUser`.
 */
export class RedisSessionStore extends RedisKeys implements SessionStore {
  constructor(options: RedisStoreOptions) {
    super(options, 'tupik:{sess}:', 'RedisSessionStore');
  }

  async #save(key: string, record: SessionRecord, onlyLive: boolean, context: StoreContext | undefined): Promise<boolean> {
    const keys = [sessionKey(key), ...(record.userId === undefined ? [] : [indexKey(record.userId)])];
    const args = [JSON.stringify(record), instant(record.expiresAt), record.lineage ?? '', onlyLive ? '1' : '0'];
    return Number(await this.script(context, SAVE, keys, ...args)) === 1;
  }

  async get(key: string, context?: StoreContext): Promise<SessionRecord | undefined> {
    return toRecord(await this.run(context, 'HMGET', sessionKey(key), 'r', 'at'));
  }

  async set(key: string, record: SessionRecord, context?: StoreContext): Promise<void> {
    await this.#save(key, record, false, context);
  }

  async delete(key: string, context?: StoreContext): Promise<void> {
    await this.script(context, DELETE, sessionKey(key));
  }

  async destroy(key: string, record: SessionRecord, context?: StoreContext): Promise<void> {
    if (record.userId === undefined || record.lineage === undefined) return this.delete(key, context);
    await this.script(context, DESTROY, [sessionKey(key), indexKey(record.userId)], record.lineage);
  }

  async deleteByUser(userId: string, context?: StoreContext): Promise<number> {
    return Number(await this.script(context, DELETE_BY_USER, indexKey(userId)));
  }

  async touch(key: string, record: SessionRecord, context?: StoreContext): Promise<boolean> {
    return this.#save(key, record, true, context);
  }

  async extend(key: string, expiresAt: number, context?: StoreContext): Promise<boolean> {
    return Number(await this.script(context, EXTEND, sessionKey(key), instant(expiresAt))) === 1;
  }

  async rotate(key: string, newKey: string, context?: StoreContext): Promise<SessionRecord | undefined> {
    return toRecord(await this.script(context, ROTATE, [sessionKey(key), sessionKey(newKey)]));
  }
}

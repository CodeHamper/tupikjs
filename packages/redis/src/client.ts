import type { StoreContext } from '@tupik/middleware';

/** What the stores need from a client: send one command (its name, then its arguments) and answer the reply. */
export interface RedisCommands {
  command(args: string[]): Promise<unknown>;
}

/** A client, or a function that gives the client of a request from its `env` (Workers bindings). It runs on every store call. */
export type RedisSource = RedisCommands | ((env: unknown, context: StoreContext | undefined) => RedisCommands | undefined);

/** The client of this call. `label` names the store in the error. */
export function resolveClient(source: RedisSource, context: StoreContext | undefined, label: string): RedisCommands {
  const client: unknown = typeof source === 'function' ? source(context?.env, context) : source;
  if (client === undefined || client === null) throw new Error(`${label}: no Redis client for this request; check the binding in env`);
  if (typeof (client as Partial<RedisCommands>).command !== 'function') {
    throw new TypeError(`${label}: the client has no command(args) method; wrap it in fromIoredis() or fromNodeRedis()`);
  }
  return client as RedisCommands;
}

/** The part of an `ioredis` client that sends a command by name. */
export interface IoredisLike {
  call(command: string, ...args: string[]): Promise<unknown>;
}

/** `RedisCommands` over an `ioredis` client. */
export function fromIoredis(redis: IoredisLike): RedisCommands {
  return { command: ([name = '', ...args]) => redis.call(name, ...args) };
}

/** The part of a `redis` (node-redis) client that sends a command given as a list. */
export interface NodeRedisLike {
  sendCommand(args: string[]): Promise<unknown>;
}

/** `RedisCommands` over a `redis` (node-redis) client, which must be connected. */
export function fromNodeRedis(client: NodeRedisLike): RedisCommands {
  return { command: (args) => client.sendCommand(args) };
}

import { Redis } from 'ioredis';
import RedisMock from 'ioredis-mock';
import { createClient } from 'redis';
import { fromIoredis, fromNodeRedis } from '../index.js';
import type { RedisCommands } from '../index.js';

/**
 * A server for the tests that need one (`redis://...`), with a database they may write to. Without it only the mock
 * runs: the same commands and scripts (it has a Lua interpreter) in one process, which says nothing about concurrency.
 */
export const SERVER_URL = process.env['TUPIK_REDIS_URL'];

export interface Backend {
  readonly client: RedisCommands;
  close(): Promise<void>;
}

export async function mock(): Promise<Backend> {
  const redis = new RedisMock();
  // The mock has a method per command and no call().
  const commands = redis as unknown as Record<string, (...args: string[]) => Promise<unknown>>;
  // Its TIME rounds the seconds and takes the microseconds from another clock, up to a second off: the scripts get the
  // real time in its place. The tests on a server run them unchanged.
  const time = (): string => {
    const now = Date.now();
    return `{'${Math.floor(now / 1000)}', '${(now % 1000) * 1000}'}`;
  };
  const call = async (name: string, ...args: string[]): Promise<unknown> =>
    commands[name.toLowerCase()]?.(...(name === 'EVAL' ? args.map((arg, index) => (index === 0 ? arg.replace("redis.call('TIME')", time()) : arg)) : args));
  return { client: fromIoredis({ call }), close: async () => redis.disconnect() };
}

export async function ioredis(): Promise<Backend> {
  const redis = new Redis(SERVER_URL ?? '');
  return { client: fromIoredis(redis), close: async () => redis.disconnect() };
}

/** Protocol 3 answers some replies with other types than protocol 2, which ioredis uses. */
export async function nodeRedis(RESP: 2 | 3): Promise<Backend> {
  const client = createClient({ url: SERVER_URL ?? '', RESP });
  await client.connect();
  return { client: fromNodeRedis(client), close: async () => client.destroy() };
}

/** `Date`: the keys expire by the clock of this process, so a test can move it. `server`: it can only wait. */
export type ExpiryClock = 'Date' | 'server';

type NamedBackend = readonly [name: string, open: () => Promise<Backend>, clock: ExpiryClock];
const onServer: readonly NamedBackend[] = [
  ['ioredis', ioredis, 'server'],
  ['node-redis, RESP2', () => nodeRedis(2), 'server'],
  ['node-redis, RESP3', () => nodeRedis(3), 'server'],
];

export const backends: readonly NamedBackend[] = [['ioredis-mock', mock, 'Date'], ...(SERVER_URL === undefined ? [] : onServer)];

let prefixes = 0;

/** A prefix no other test uses, even on a server that several runs share. */
export function freshPrefix(): string {
  prefixes += 1;
  return `t:${crypto.randomUUID().slice(0, 8)}:${prefixes}:`;
}

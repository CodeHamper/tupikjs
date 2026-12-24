import type { StoreContext } from '@tupik/middleware';
import { resolveClient } from './client.js';
import type { RedisSource } from './client.js';

export interface RedisStoreOptions {
  /** The client, or a function that gives it for a request. The store never opens or closes connections. */
  client: RedisSource;
  /** Start of every key the store writes. Each store has its own default. */
  prefix?: string;
}

/** What the stores share: the client and the prefix of the keys. Every command names a key, so a cluster can route it. */
export abstract class RedisKeys {
  readonly #client: RedisSource;
  readonly #prefix: string;
  readonly #label: string;

  constructor(options: RedisStoreOptions, prefix: string, label: string) {
    if (options?.client === undefined || options.client === null) throw new TypeError(`${label}: client is required`);
    this.#client = options.client;
    this.#prefix = options.prefix ?? prefix;
    this.#label = label;
  }

  /** `name key ...args`. Errors go up as the client throws them. */
  protected async run(context: StoreContext | undefined, name: string, key: string, ...args: string[]): Promise<unknown> {
    return resolveClient(this.#client, context, this.#label).command([name, this.#prefix + key, ...args]);
  }

  /** Runs a script on a key, or on several of one cluster slot. Redis runs it alone: no other command lands between its steps. */
  protected async script(context: StoreContext | undefined, source: string, key: string | readonly string[], ...args: string[]): Promise<unknown> {
    const keys = (typeof key === 'string' ? [key] : key).map((each) => this.#prefix + each);
    return resolveClient(this.#client, context, this.#label).command(['EVAL', source, String(keys.length), ...keys, ...args]);
  }
}

/** A duration as Redis takes it: whole milliseconds, and at least one, because it refuses an expiry of 0. */
export function wholeMs(ms: number): string {
  return String(Math.max(1, Math.ceil(ms)));
}

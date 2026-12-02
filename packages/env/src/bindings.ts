import { field, Invalid } from './fields.js';
import type { EnvField, Resolve } from './fields.js';

/** Minimal Cloudflare binding shapes; pass the real type for full typing: `binding.d1<D1Database>()`. */
export interface D1Like {
  prepare(query: string): unknown;
  batch(statements: unknown[]): Promise<unknown>;
}
export interface KVLike {
  get(key: string, ...options: never[]): Promise<unknown>;
  put(key: string, value: never, ...options: never[]): Promise<unknown>;
  delete(key: string): Promise<unknown>;
}
export interface R2Like {
  get(key: string, ...options: never[]): Promise<unknown>;
  put(key: string, value: never, ...options: never[]): Promise<unknown>;
  head(key: string): Promise<unknown>;
}
export interface QueueLike {
  send(message: never, ...options: never[]): Promise<unknown>;
  sendBatch(messages: never, ...options: never[]): Promise<unknown>;
}
export interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: never, ...options: never[]): unknown;
}
export interface RateLimitLike {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}
export interface ServiceLike {
  fetch(input: never, init?: never): Promise<Response>;
}

/** Default output type per binding kind. */
export interface BindingTypes {
  d1: D1Like;
  kv: KVLike;
  r2: R2Like;
  queue: QueueLike;
  durableObject: DurableObjectNamespaceLike;
  rateLimit: RateLimitLike;
  service: ServiceLike;
}

export type BindingKind = keyof BindingTypes;

/** Methods a binding must have (duck typing: they may live on the prototype). */
const BINDINGS: { readonly [TKind in BindingKind]: { readonly label: string; readonly methods: readonly string[] } } = {
  d1: { label: 'D1 database', methods: ['prepare', 'batch'] },
  kv: { label: 'KV namespace', methods: ['get', 'put', 'delete'] },
  r2: { label: 'R2 bucket', methods: ['get', 'put', 'head'] },
  queue: { label: 'Queue', methods: ['send', 'sendBatch'] },
  durableObject: { label: 'Durable Object namespace', methods: ['idFromName', 'get'] },
  rateLimit: { label: 'Rate Limit', methods: ['limit'] },
  service: { label: 'Service binding', methods: ['fetch'] },
};

export interface BindingOptions {
  /** Missing binding gives `undefined` instead of failing. */
  readonly optional?: boolean;
}

export type BindingBuilder<TKind extends BindingKind> = <TBinding = BindingTypes[TKind], const TOptions extends BindingOptions = {}>(
  options?: TOptions,
) => EnvField<Resolve<NoInfer<TBinding>, TOptions>>;

function bindingField(kind: BindingKind, options: BindingOptions | undefined): EnvField<unknown> {
  const { label, methods } = BINDINGS[kind];
  return field(
    'binding',
    options,
    (raw) => {
      const target = raw as Record<string, unknown>;
      const ok = (typeof raw === 'object' || typeof raw === 'function') && methods.every((method) => typeof target[method] === 'function');
      return ok ? raw : new Invalid(`expected a ${label} binding (${methods.join(', ')})`);
    },
    `missing ${label} binding`,
  );
}

/** Cloudflare bindings checked by shape: `binding.d1()`, `binding.kv()`, `binding.r2()`, ... */
export const binding = Object.fromEntries(
  (Object.keys(BINDINGS) as BindingKind[]).map((kind) => [kind, (options?: BindingOptions) => bindingField(kind, options)]),
  // Built from BINDINGS key by key: each builder only differs in its (type-level) output.
) as unknown as { readonly [TKind in BindingKind]: BindingBuilder<TKind> };

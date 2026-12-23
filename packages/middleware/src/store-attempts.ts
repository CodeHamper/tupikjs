/**
 * How `idempotency` and `webhookSignature` hold a key of a `TtlStore` while a request runs, and what they do when the
 * store fails: every step is safe to repeat, because the stored entry says which attempt wrote it.
 */
import type { StoreContext } from './bindings.js';
import type { Awaitable } from './headers.js';
import { optionalNumber } from './numeric-options.js';
import type { TtlStore } from './ttl-store.js';

/** What is stored while an attempt runs. `attempt` says which run owns the entry. */
export interface PendingAttempt {
  readonly state: 'pending';
  readonly attempt: string;
}

export interface StoreErrorInfo {
  /**
   * What the store could not do after the handler ran: `'complete'` (record the outcome) or `'release'` (free the key
   * of a failed attempt). Either way the entry stays pending until `pendingTtlMs`.
   */
  readonly operation: 'complete' | 'release';
}

/** What to do when the store fails. */
export interface StoreFailureOptions {
  /** Extra tries of a store call that threw. Default 2; `0` turns them off. */
  storeRetries?: number;
  /** Wait before the first extra try, doubled for each one after it. Default 50 ms. */
  storeRetryDelayMs?: number;
  /**
   * Called when the store still fails after the handler ran. The client gets the answer (or the error) of the handler
   * all the same. Default: `console.error`. A failure before the handler runs is thrown instead, like any other error.
   */
  onStoreError?: (error: unknown, info: StoreErrorInfo) => Awaitable<void>;
}

/** The outcome of a claim: the key is ours, or `current` is what somebody else stored under it. */
export type Claim = { readonly held: true } | { readonly held: false; readonly current: unknown };

export interface Attempts {
  /**
   * Takes `key` for `own`. When `add` throws, the entry may have been written all the same (the answer was lost), so
   * the retry recognizes an entry of this very attempt. Throws when the store keeps failing: nothing ran yet.
   */
  claim(key: string, own: PendingAttempt, ttlMs: number, context: StoreContext | undefined): Promise<Claim>;
  /** Runs `write`, which records the outcome of a finished attempt. Never throws. */
  complete(write: () => Awaitable<void>): Promise<void>;
  /** Frees `key` after a failed attempt, unless another attempt holds it by now. Never throws. */
  release(key: string, own: PendingAttempt, context: StoreContext | undefined): Promise<void>;
}

export function newAttempt(): PendingAttempt {
  return { state: 'pending', attempt: crypto.randomUUID() };
}

function writtenBy(value: unknown, own: PendingAttempt): boolean {
  return (value as Partial<PendingAttempt> | null | undefined)?.attempt === own.attempt;
}

/** For stores without `setIf`/`deleteIf`: whether the live value of `key` was visibly written by someone else. */
async function heldByOther(store: TtlStore, key: string, own: PendingAttempt, context: StoreContext | undefined): Promise<boolean> {
  const current = await store.get(key, context);
  // Absent counts as ours: an eventually consistent store may not show the entry it just took.
  return current !== undefined && !writtenBy(current, own);
}

async function releaseAttempt(store: TtlStore, key: string, own: PendingAttempt, context: StoreContext | undefined): Promise<void> {
  if (store.deleteIf !== undefined) await store.deleteIf(key, own, context);
  else if (!(await heldByOther(store, key, own, context))) await store.delete(key, context);
}

/** Replaces the pending entry of `own` with `value`; stores it too when the entry expired and nobody took the key. */
export async function completeAttempt(
  store: TtlStore,
  key: string,
  own: PendingAttempt,
  value: unknown,
  ttlMs: number,
  context: StoreContext | undefined,
): Promise<void> {
  if (store.setIf !== undefined) {
    if (!(await store.setIf(key, own, value, ttlMs, context))) await store.add(key, value, ttlMs, context);
  } else if (!(await heldByOther(store, key, own, context))) await store.set(key, value, ttlMs, context);
}

/** `label` names the middleware in the errors. */
export function createAttempts(label: string, store: TtlStore, options: StoreFailureOptions): Attempts {
  const retries = optionalNumber(label, 'storeRetries', options.storeRetries, 2);
  const delayMs = optionalNumber(label, 'storeRetryDelayMs', options.storeRetryDelayMs, 50);
  const { onStoreError } = options;

  const persist = async <T>(step: () => Awaitable<T>): Promise<T> => {
    for (let retry = 0; ; retry += 1) {
      try {
        return await step();
      } catch (error) {
        if (retry >= retries) throw error;
        await new Promise((resolve) => setTimeout(resolve, delayMs * 2 ** retry));
      }
    }
  };
  const report = async (error: unknown, operation: StoreErrorInfo['operation']): Promise<void> => {
    if (onStoreError === undefined) {
      console.error(`${label}: the store failed to ${operation} an attempt after the handler ran:`, error);
      return;
    }
    try {
      await onStoreError(error, { operation });
    } catch (hookError) {
      // The handler already ran: its answer goes out whatever happens here.
      console.error(`${label}: onStoreError threw:`, hookError);
    }
  };
  const settle = async (operation: StoreErrorInfo['operation'], step: () => Awaitable<void>): Promise<void> => {
    try {
      await persist(step);
    } catch (error) {
      await report(error, operation);
    }
  };

  return {
    async claim(key, own, ttlMs, context) {
      try {
        return await persist(async (): Promise<Claim> => {
          if (await store.add(key, own, ttlMs, context)) return { held: true };
          const current = await store.get(key, context);
          return writtenBy(current, own) ? { held: true } : { held: false, current };
        });
      } catch (error) {
        // One of the failed calls may have stored the entry. Nothing ran, so do not make the client wait for its TTL.
        try {
          await releaseAttempt(store, key, own, context);
        } catch {
          // The store is still failing, and the error of the claim already says so.
        }
        throw error;
      }
    },
    complete: (write) => settle('complete', write),
    release: (key, own, context) => settle('release', () => releaseAttempt(store, key, own, context)),
  };
}

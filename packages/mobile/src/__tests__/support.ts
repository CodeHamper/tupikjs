import { vi } from 'vitest';
import type { TokenStore } from '../token-store.js';

/** Runs every pending promise callback without moving the fake clock. */
export async function flush(): Promise<void> {
  for (let turn = 0; turn < 60; turn += 1) await Promise.resolve();
}

/** A promise settled by the test, so the order of events is written in the test and not left to a clock. */
export function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void } {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

export function fakeStore(initial: Record<string, string> = {}): TokenStore & { values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return {
    values,
    get: vi.fn(async (key: string) => values.get(key) ?? null),
    set: vi.fn(async (key: string, value: string) => void values.set(key, value)),
    delete: vi.fn(async (key: string) => void values.delete(key)),
  };
}

/** An event stream the test writes to. `cancelled` tells whether the reader let go of it. */
export function eventSource(): { response: Response; write: (text: string) => void; end: () => void; fail: (error: unknown) => void; cancelled: () => boolean } {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({ start: (value) => { controller = value; }, cancel: () => { cancelled = true; } });
  return {
    response: new Response(body, { headers: { 'content-type': 'text/event-stream' } }),
    write: (text) => controller.enqueue(new TextEncoder().encode(text)),
    end: () => controller.close(),
    fail: (error) => controller.error(error),
    cancelled: () => cancelled,
  };
}

/** AbortSignal that counts its listeners, to prove they are removed. */
export function countingSignal(): { controller: AbortController; listeners: () => number } {
  const controller = new AbortController();
  let count = 0;
  const { signal } = controller;
  const add = signal.addEventListener.bind(signal);
  const remove = signal.removeEventListener.bind(signal);
  signal.addEventListener = (...args: Parameters<typeof add>) => { count += 1; add(...args); };
  signal.removeEventListener = (...args: Parameters<typeof remove>) => { count -= 1; remove(...args); };
  return { controller, listeners: () => count };
}

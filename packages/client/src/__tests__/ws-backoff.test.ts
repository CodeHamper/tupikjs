import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWebSocket } from '../index.js';
import type { WebSocketLike, WebSocketListener } from '../index.js';

/**
 * A server that accepts every connection and closes it after `lifetimes[n]` ms (the last value repeats).
 * `starts` records when each connection was opened, so the test reads the gaps between attempts.
 */
function scriptedServer(lifetimes: readonly number[]): { WebSocket: new (url: string) => WebSocketLike; starts: number[] } {
  const starts: number[] = [];
  class Scripted implements WebSocketLike {
    readonly readyState = 1;
    readonly #listeners = new Map<string, Set<WebSocketListener>>();
    constructor(_url: string) {
      const index = starts.length;
      starts.push(Date.now());
      const lifetime = Math.max(1, lifetimes[Math.min(index, lifetimes.length - 1)] ?? 1);
      setTimeout(() => this.#emit('open'), 0);
      setTimeout(() => this.#emit('close'), lifetime);
    }
    addEventListener(type: string, listener: WebSocketListener): void {
      const set = this.#listeners.get(type) ?? new Set<WebSocketListener>();
      set.add(listener);
      this.#listeners.set(type, set);
    }
    send(): void {}
    close(): void {}
    #emit(type: string): void {
      for (const listener of this.#listeners.get(type) ?? []) listener({ type });
    }
  }
  return { WebSocket: Scripted, starts };
}

/** Gap between the start of each connection and the previous one. */
function gaps(starts: readonly number[]): number[] {
  return starts.slice(1).map((start, index) => start - (starts[index] ?? 0));
}

afterEach(() => {
  vi.useRealTimers();
});

describe('@tupik/client — WebSocket backoff with an accept-then-close server', () => {
  it('grows the interval between attempts when every connection closes right after opening', async () => {
    vi.useFakeTimers();
    const server = scriptedServer([10]);
    createWebSocket('ws://h/live', { WebSocket: server.WebSocket, reconnect: { baseDelayMs: 500, maxDelayMs: 30_000 } });
    await vi.advanceTimersByTimeAsync(20_000);
    const between = gaps(server.starts);
    // Each gap is the 10 ms lifetime plus 500, 1000, 2000, 4000 ms: strictly growing, never a burst.
    expect(between.slice(0, 4)).toEqual([510, 1010, 2010, 4010]);
    expect(between.every((gap, index) => index === 0 || gap > (between[index - 1] ?? 0))).toBe(true);
  });

  it('caps the delay at maxDelayMs', async () => {
    vi.useFakeTimers();
    const server = scriptedServer([10]);
    createWebSocket('ws://h/live', { WebSocket: server.WebSocket, reconnect: { baseDelayMs: 500, maxDelayMs: 1500 } });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(gaps(server.starts).slice(0, 5)).toEqual([510, 1010, 1510, 1510, 1510]);
  });

  it('stops after maxAttempts reconnects that never stayed open', async () => {
    vi.useFakeTimers();
    const server = scriptedServer([10]);
    createWebSocket('ws://h/live', { WebSocket: server.WebSocket, reconnect: { maxAttempts: 2, baseDelayMs: 100 } });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.starts).toHaveLength(3);
  });

  it('starts counting again only after a connection stayed open for the stable period', async () => {
    vi.useFakeTimers();
    // Three short connections, one that stays open for 6 s, then short ones again.
    const server = scriptedServer([10, 10, 10, 6_000, 10]);
    createWebSocket('ws://h/live', { WebSocket: server.WebSocket, reconnect: { baseDelayMs: 500, maxDelayMs: 30_000 } });
    await vi.advanceTimersByTimeAsync(60_000);
    const between = gaps(server.starts);
    // The short connections before it kept growing the delay: 500, 1000, 2000 after each close.
    expect(between.slice(0, 3)).toEqual([510, 1010, 2010]);
    // The 6 s connection counted as stable, so the reconnect after it starts over at the base delay.
    // 6 s lifetime plus the 500 ms base delay.
    expect(between[3]).toBe(6_500);
  });

  it('does not reset the count on an open that closes before the stable period', async () => {
    vi.useFakeTimers();
    const server = scriptedServer([4_000]);
    createWebSocket('ws://h/live', { WebSocket: server.WebSocket, reconnect: { baseDelayMs: 500, maxDelayMs: 30_000 } });
    await vi.advanceTimersByTimeAsync(40_000);
    // Each connection lives 4 s, under the 5 s stable period, so the delays keep doubling.
    expect(gaps(server.starts).slice(0, 4)).toEqual([4_500, 5_000, 6_000, 8_000]);
  });
});

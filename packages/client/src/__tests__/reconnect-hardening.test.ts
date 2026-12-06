import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectSse, createWebSocket } from '../index.js';
import type { SseEvent, WebSocketEventType, WebSocketListener } from '../index.js';

/** Minimal socket that emits on demand, so the test controls every close. */
class ManualSocket {
  static instances: ManualSocket[] = [];
  readyState = 0;
  readonly #listeners = new Map<WebSocketEventType, Set<WebSocketListener>>();
  constructor(readonly url: string) { ManualSocket.instances.push(this); }
  send(): void {}
  close(): void { this.emit('close', { code: 1000 }); }
  addEventListener(type: WebSocketEventType, listener: WebSocketListener): void {
    const set = this.#listeners.get(type) ?? new Set<WebSocketListener>();
    set.add(listener);
    this.#listeners.set(type, set);
  }
  emit(type: WebSocketEventType, event: unknown): void {
    for (const listener of this.#listeners.get(type) ?? []) listener(event);
  }
}

function sseStream(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}

afterEach(() => {
  vi.useRealTimers();
  ManualSocket.instances = [];
});

describe('@tupik/client — WebSocket listener errors never escape the timer', () => {
  it('a throwing error listener does not stop the reconnect', async () => {
    vi.useFakeTimers();
    let opens = 0;
    class Flaky extends ManualSocket {
      constructor(url: string) {
        opens += 1;
        if (opens === 2) throw new SyntaxError('bad url');
        super(url);
      }
    }
    const socket = createWebSocket('ws://h', { WebSocket: Flaky, reconnect: { baseDelayMs: 100 } });
    socket.addEventListener('error', () => { throw new Error('listener boom'); });
    ManualSocket.instances[0]?.emit('close', { code: 1006 });
    await vi.advanceTimersByTimeAsync(100);
    // The second open threw: the reconnect must still be scheduled and reach a third open.
    await vi.advanceTimersByTimeAsync(200);
    expect(opens).toBe(3);
    expect(ManualSocket.instances).toHaveLength(2);
    socket.close();
  });

  it('a throwing close listener does not stop the reconnect', async () => {
    vi.useFakeTimers();
    const socket = createWebSocket('ws://h', { WebSocket: ManualSocket, reconnect: { baseDelayMs: 100 } });
    socket.addEventListener('close', () => { throw new Error('close listener boom'); });
    expect(() => ManualSocket.instances[0]?.emit('close', { code: 1006 })).not.toThrow();
    await vi.advanceTimersByTimeAsync(100);
    expect(ManualSocket.instances).toHaveLength(2);
    socket.close();
  });
});

describe('@tupik/client — WebSocket close() is final', () => {
  it('a duplicate close event does not leave a timer that reopens the socket after close()', async () => {
    vi.useFakeTimers();
    const socket = createWebSocket('ws://h', { WebSocket: ManualSocket, reconnect: { baseDelayMs: 100 } });
    const first = ManualSocket.instances[0];
    first?.emit('close', { code: 1006 });
    first?.emit('close', { code: 1006 });
    socket.close();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(ManualSocket.instances).toHaveLength(1);
  });
});

describe('@tupik/client — reconnect delays are validated', () => {
  it('rejects NaN, negative and non-numeric WebSocket delays at creation', () => {
    expect(() => createWebSocket('ws://h', { WebSocket: ManualSocket, reconnect: { baseDelayMs: Number.NaN } })).toThrow(RangeError);
    expect(() => createWebSocket('ws://h', { WebSocket: ManualSocket, reconnect: { baseDelayMs: -1 } })).toThrow(RangeError);
    expect(() => createWebSocket('ws://h', { WebSocket: ManualSocket, reconnect: { maxDelayMs: Number.NaN } })).toThrow(RangeError);
    expect(() => createWebSocket('ws://h', { WebSocket: ManualSocket, reconnect: { maxAttempts: Number.NaN } })).toThrow(RangeError);
  });

  it('floors a zero WebSocket delay so an instantly failing server is not a busy loop', async () => {
    vi.useFakeTimers();
    createWebSocket('ws://h', { WebSocket: ManualSocket, reconnect: { baseDelayMs: 0 } });
    ManualSocket.instances[0]?.emit('close', { code: 1006 });
    await vi.advanceTimersByTimeAsync(99);
    expect(ManualSocket.instances).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(ManualSocket.instances).toHaveLength(2);
  });

  it('accepts an Infinity ceiling by clamping it instead of throwing', () => {
    expect(() => createWebSocket('ws://h', { WebSocket: ManualSocket, reconnect: { maxDelayMs: Infinity } })).not.toThrow();
  });

  it('rejects NaN, negative and non-numeric SSE reconnect options when the stream starts', async () => {
    const fetchImpl = (async () => new Response(sseStream('data: a\n\n'), { headers: { 'content-type': 'text/event-stream' } })) as typeof fetch;
    const run = async (reconnect: { delayMs?: number; maxAttempts?: number }): Promise<SseEvent[]> => {
      const events: SseEvent[] = [];
      for await (const event of connectSse('http://h/e', { fetch: fetchImpl, reconnect })) events.push(event);
      return events;
    };
    await expect(run({ delayMs: Number.NaN })).rejects.toThrow(RangeError);
    await expect(run({ delayMs: -5 })).rejects.toThrow(RangeError);
    await expect(run({ maxAttempts: Number.NaN })).rejects.toThrow(RangeError);
  });
});

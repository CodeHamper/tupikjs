import { describe, expect, it, vi } from 'vitest';
import { connectSse, createWebSocket, ReconnectingWebSocket, streamSse } from '../index.js';
import type { SseEvent, WebSocketEventType, WebSocketListener } from '../index.js';

function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

function sseResponse(...chunks: string[]): Response {
  return new Response(streamOf(...chunks), { headers: { 'content-type': 'text/event-stream' } });
}

function sseServer(responses: (() => Response)[]): { fetch: typeof fetch; requests: Request[] } {
  const requests: Request[] = [];
  const impl = async (input: RequestInfo | URL): Promise<Response> => {
    if (!(input instanceof Request)) throw new Error('expected a Request');
    requests.push(input);
    const next = responses[requests.length - 1];
    if (next === undefined) throw new TypeError('fetch failed');
    return next();
  };
  return { fetch: impl as typeof fetch, requests };
}

async function collect(source: AsyncIterable<SseEvent>, limit = Infinity): Promise<SseEvent[]> {
  const events: SseEvent[] = [];
  for await (const event of source) {
    events.push(event);
    if (events.length >= limit) break;
  }
  return events;
}

describe('@tupik/client — SSE end of stream', () => {
  it('discards an event whose terminating blank line never arrives', async () => {
    expect(await collect(streamSse(streamOf('data: a\n\n', 'data: b\n')))).toEqual([{ event: 'message', data: 'a' }]);
  });
});

describe('@tupik/client — connectSse', () => {
  it('sends accept/headers and stops at end of stream when reconnect is off (default)', async () => {
    const server = sseServer([() => sseResponse('data: a\n\n')]);
    const events = await collect(connectSse('http://h/events', { fetch: server.fetch, headers: { authorization: 'Bearer t' } }));
    expect(events).toEqual([{ event: 'message', data: 'a' }]);
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0]?.headers.get('accept')).toBe('text/event-stream');
    expect(server.requests[0]?.headers.get('authorization')).toBe('Bearer t');
    expect(server.requests[0]?.headers.has('last-event-id')).toBe(false);
  });

  it('reconnects with Last-Event-ID, using the server retry delay', async () => {
    const server = sseServer([
      () => sseResponse('retry: 1\nid: 7\ndata: a\n\n'),
      () => { throw new TypeError('reset'); },
      () => sseResponse('data: b\n\n'),
    ]);
    const events = await collect(connectSse('http://h/events', { fetch: server.fetch, reconnect: { delayMs: 60_000 } }), 2);
    expect(events.map((e) => e.data)).toEqual(['a', 'b']);
    expect(server.requests[1]?.headers.get('last-event-id')).toBe('7');
    expect(server.requests[2]?.headers.get('last-event-id')).toBe('7');
  });

  it('applies retry: and id: from a frame without data (WHATWG), before any event', async () => {
    const server = sseServer([
      () => sseResponse('retry: 1\n\n', 'id: 9\n\n'),
      () => sseResponse('data: b\n\n'),
    ]);
    const events = await collect(connectSse('http://h/events', { fetch: server.fetch, reconnect: { delayMs: 60_000 } }), 1);
    expect(events.map((e) => e.data)).toEqual(['b']);
    expect(server.requests[1]?.headers.get('last-event-id')).toBe('9');
  });

  it('streamSse reports data-less id/retry frames to onControl without yielding them', async () => {
    const controls: unknown[] = [];
    const events = await collect(streamSse(streamOf('retry: 5\n\nid: 3\n\ndata: x\n\n'), { onControl: (fields) => controls.push(fields) }));
    expect(events).toEqual([{ event: 'message', data: 'x', id: '3', retry: 5 }]);
    expect(controls).toEqual([{ retry: 5 }, { id: '3' }]);
  });

  it('gives up after maxAttempts consecutive failed reconnects', async () => {
    const server = sseServer([() => sseResponse('data: a\n\n')]);
    const run = collect(connectSse('http://h/events', { fetch: server.fetch, reconnect: { delayMs: 1, maxAttempts: 2 } }));
    await expect(run).rejects.toThrow('fetch failed');
    expect(server.requests).toHaveLength(3);
  });

  it('fails without reconnecting on an HTTP error or a non event-stream response', async () => {
    const server = sseServer([() => new Response('no', { status: 500 })]);
    await expect(collect(connectSse('http://h/e', { fetch: server.fetch, reconnect: true }))).rejects.toThrow('500');
    expect(server.requests).toHaveLength(1);
    const html = sseServer([() => new Response('<p>', { headers: { 'content-type': 'text/html' } })]);
    await expect(collect(connectSse('http://h/e', { fetch: html.fetch, reconnect: true }))).rejects.toThrow('text/event-stream');
  });

  it('ends quietly when the caller aborts', async () => {
    const controller = new AbortController();
    const server = sseServer([() => sseResponse('data: a\n\n'), () => sseResponse('data: b\n\n')]);
    const events: SseEvent[] = [];
    for await (const event of connectSse('http://h/e', { fetch: server.fetch, signal: controller.signal, reconnect: { delayMs: 1 } })) {
      events.push(event);
      controller.abort();
    }
    expect(events).toHaveLength(1);
  });
});

class FakeSocket {
  static instances: FakeSocket[] = [];
  readyState = 0;
  readonly sent: string[] = [];
  readonly #listeners = new Map<WebSocketEventType, Set<WebSocketListener>>();
  constructor(readonly url: string) { FakeSocket.instances.push(this); }
  send(data: string): void { this.sent.push(data); }
  close(): void { this.emit('close', { code: 1000 }); }
  addEventListener(type: WebSocketEventType, listener: WebSocketListener): void {
    const set = this.#listeners.get(type) ?? new Set<WebSocketListener>();
    set.add(listener);
    this.#listeners.set(type, set);
  }
  removeEventListener(type: WebSocketEventType, listener: WebSocketListener): void { this.#listeners.get(type)?.delete(listener); }
  emit(type: WebSocketEventType, event: unknown): void {
    if (type === 'open') this.readyState = 1;
    if (type === 'close') this.readyState = 3;
    for (const listener of this.#listeners.get(type) ?? []) listener(event);
  }
}

describe('@tupik/client — WebSocket reconnect', () => {
  it('keeps returning the raw socket when reconnect is off', () => {
    FakeSocket.instances = [];
    expect(createWebSocket('ws://h', { WebSocket: FakeSocket })).toBeInstanceOf(FakeSocket);
  });

  it('reopens with backoff after an unexpected close and keeps listeners', async () => {
    vi.useFakeTimers();
    try {
      FakeSocket.instances = [];
      const socket = createWebSocket('ws://h', { WebSocket: FakeSocket, reconnect: { baseDelayMs: 100, maxDelayMs: 1000 } });
      expect(socket).toBeInstanceOf(ReconnectingWebSocket);
      const messages: unknown[] = [];
      socket.addEventListener('message', (event) => messages.push(event));
      FakeSocket.instances[0]?.emit('close', { code: 1006 });
      await vi.advanceTimersByTimeAsync(99);
      expect(FakeSocket.instances).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(FakeSocket.instances).toHaveLength(2);
      FakeSocket.instances[1]?.emit('open', {});
      FakeSocket.instances[1]?.emit('message', 'hi');
      expect(messages).toEqual(['hi']);
      expect(socket.readyState).toBe(1);
      socket.send('x');
      expect(FakeSocket.instances[1]?.sent).toEqual(['x']);

      socket.close();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(FakeSocket.instances).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops after maxAttempts and requires event support', async () => {
    vi.useFakeTimers();
    try {
      FakeSocket.instances = [];
      createWebSocket('ws://h', { WebSocket: FakeSocket, reconnect: { baseDelayMs: 1, maxAttempts: 1 } });
      FakeSocket.instances[0]?.emit('close', {});
      await vi.advanceTimersByTimeAsync(1);
      FakeSocket.instances[1]?.emit('close', {});
      await vi.advanceTimersByTimeAsync(1000);
      expect(FakeSocket.instances).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
    class Bare { readyState = 0; send(): void {} close(): void {} }
    expect(() => createWebSocket('ws://h', { WebSocket: Bare, reconnect: true })).toThrow(TypeError);
  });
});

describe('@tupik/client — SSE review fixes', () => {
  it('cancels the body of an HTTP error or a non event-stream response before failing', async () => {
    const cancelled: boolean[] = [];
    const unreadBody = (index: number): ReadableStream<Uint8Array> => new ReadableStream<Uint8Array>({
      pull(controller) { controller.enqueue(new TextEncoder().encode('no')); },
      cancel() { cancelled[index] = true; },
    });
    const http = sseServer([() => new Response(unreadBody(0), { status: 500 })]);
    await expect(collect(connectSse('http://h/e', { fetch: http.fetch }))).rejects.toThrow('500');
    const html = sseServer([() => new Response(unreadBody(1), { headers: { 'content-type': 'text/html' } })]);
    await expect(collect(connectSse('http://h/e', { fetch: html.fetch }))).rejects.toThrow('text/event-stream');
    expect(cancelled).toEqual([true, true]);
  });

  it('ignores a retry value that is not all digits (WHATWG)', async () => {
    const controls: unknown[] = [];
    await collect(streamSse(streamOf('retry: \n\nretry: -5\n\nretry: 1.5\n\ndata: x\n\n'), { onControl: (fields) => controls.push(fields) }));
    expect(controls).toEqual([]);
  });

  it('never reconnects faster than 100 ms, even with retry: 0 and no attempt limit', async () => {
    const server = sseServer([() => sseResponse('retry: 0\n\n'), () => sseResponse('retry: 0\n\n'), () => sseResponse('retry: 0\n\n')]);
    const started = Date.now();
    await expect(collect(connectSse('http://h/e', { fetch: server.fetch, reconnect: { maxAttempts: 2 } }))).rejects.toThrow('attempts exhausted');
    expect(server.requests).toHaveLength(3);
    expect(Date.now() - started).toBeGreaterThanOrEqual(150);
  });
});

describe('@tupik/client — WebSocket reconnect review fixes', () => {
  it('keeps reconnecting when opening the next socket throws, and reports the error to listeners', async () => {
    let opens = 0;
    const sockets: FakeSocket[] = [];
    class FlakySocket extends FakeSocket {
      constructor(url: string) {
        opens += 1;
        if (opens === 2) throw new SyntaxError('bad url');
        super(url);
        sockets.push(this);
      }
    }
    const errors: unknown[] = [];
    const socket = createWebSocket('ws://h', { WebSocket: FlakySocket, reconnect: { baseDelayMs: 1 } });
    socket.addEventListener('error', (event) => errors.push(event));
    sockets[0]?.emit('close', { code: 1006 });
    await vi.waitFor(() => expect(sockets).toHaveLength(2));
    expect(errors).toEqual([expect.any(SyntaxError)]);
    socket.close();
  });
});

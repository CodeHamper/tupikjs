import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WebSocketEventType, WebSocketListener } from '@tupik/client';
import { openEventStream, openSocket, pauseInBackground, StreamResponseError } from '../index.js';
import type { EventStreamOptions, SocketOptions, SocketRequest, StreamStatus } from '../index.js';
import { createBackoff } from '../backoff.js';
import { countingSignal, deferred, eventSource, flush } from './support.js';

const URL_ = 'https://api.acme.test/events';
/** No jitter: the delay is the ceiling, so the tests can name it. */
const exact = { random: () => 1 };

beforeEach(() => void vi.useFakeTimers({ now: 0 }));
afterEach(() => {
  // No test leaves a timer behind.
  expect(vi.getTimerCount()).toBe(0);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('backoff', () => {
  it('doubles up to the ceiling, with half of each delay random', () => {
    const at = (random: number) => createBackoff({ baseDelayMs: 1000, maxDelayMs: 5000, random: () => random });
    expect([0, 1, 2, 3, 9999].map((attempt) => at(1).delay(attempt))).toEqual([1000, 2000, 4000, 5000, 5000]);
    expect([0, 1, 2, 3].map((attempt) => at(0).delay(attempt))).toEqual([500, 1000, 2000, 2500]);
  });

  it('waits at least what the server asked, never less than 100 ms nor more than a timer takes', () => {
    const backoff = createBackoff({ baseDelayMs: 0, random: () => 0 });
    expect(backoff.delay(0)).toBe(100);
    expect(backoff.delay(0, 7000)).toBe(7000);
    expect(backoff.delay(0, Infinity)).toBe(2_147_483_647);
    // After days without a network: `2 ** attempt` is Infinity from 1024 on.
    for (const options of [{ baseDelayMs: 0 }, { maxDelayMs: Infinity }, { baseDelayMs: Infinity, maxDelayMs: Infinity }, {}]) {
      for (const attempt of [0, 30, 1023, 1024, Infinity]) {
        for (const random of [0, 1]) {
          const delay = createBackoff({ ...options, random: () => random }).delay(attempt);
          expect(delay).toBeGreaterThanOrEqual(100);
          expect(delay).toBeLessThanOrEqual(2_147_483_647);
        }
      }
    }
  });

  it('uses Math.random by default and refuses values that are not a delay', () => {
    const delay = createBackoff().delay(0);
    expect(delay).toBeGreaterThanOrEqual(500);
    expect(delay).toBeLessThanOrEqual(1000);
    for (const value of [-1, Number.NaN, '5' as unknown as number]) expect(() => createBackoff({ baseDelayMs: value })).toThrow(RangeError);
  });
});

function sse(answers: readonly (() => Response | Promise<Response>)[], options: Partial<EventStreamOptions> = {}) {
  const requests: Request[] = [];
  const queue = [...answers];
  const statuses: StreamStatus[] = [];
  const events: string[] = [];
  const errors: unknown[] = [];
  const stream = openEventStream(URL_, {
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(new Request(input, init));
      const answer = queue.shift();
      if (answer === undefined) throw new TypeError('offline');
      return answer();
    }) as typeof fetch,
    backoff: exact,
    onEvent: (event) => events.push(event.data),
    onStatus: (status) => statuses.push(status),
    onError: (error) => errors.push(error),
    ...options,
  });
  return { stream, requests, statuses, events, errors };
}

describe('openEventStream', () => {
  it('delivers events and reconnects with the last id after a drop', async () => {
    const first = eventSource();
    const second = eventSource();
    const { stream, requests, statuses, events } = sse([() => first.response, () => second.response], { headers: { 'x-app': '1' }, lastEventId: '4' });
    expect(stream.status).toBe('connecting');
    await flush();
    first.write('id: 5\ndata: a\n\n');
    await flush();
    first.end();
    await flush();
    expect(stream.status).toBe('waiting');
    await vi.advanceTimersByTimeAsync(999);
    expect(requests).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    second.write('data: b\n\n');
    await flush();
    expect(events).toEqual(['a', 'b']);
    expect(requests.map((request) => request.headers.get('last-event-id'))).toEqual(['4', '5']);
    expect(requests[0]?.headers.get('accept')).toBe('text/event-stream');
    expect(requests[0]?.headers.get('x-app')).toBe('1');
    expect(statuses).toEqual(['open', 'waiting', 'connecting', 'open']);
    stream.close();
    await flush();
    expect(stream.status).toBe('closed');
  });

  it('grows the delay while the server is down, and starts over after a stable connection', async () => {
    const good = eventSource();
    const { stream, requests, errors } = sse([() => { throw new TypeError('x'); }, () => { throw new TypeError('x'); }, () => good.response]);
    await flush();
    await vi.advanceTimersByTimeAsync(1000);
    expect(requests).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1999);
    expect(requests).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(stream.status).toBe('open');
    await vi.advanceTimersByTimeAsync(5000);
    good.fail(new Error('reset'));
    await flush();
    await vi.advanceTimersByTimeAsync(1000);
    expect(requests).toHaveLength(4);
    expect(errors.slice(0, 3)).toEqual([new TypeError('x'), new TypeError('x'), new Error('reset')]);
    stream.close();
  });

  it('a server that accepts and closes at once does not reset the delay', async () => {
    const closed = () => { const source = eventSource(); source.end(); return source.response; };
    const { stream, requests } = sse([closed, closed, closed]);
    await flush();
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(1999);
    expect(requests).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(requests).toHaveLength(3);
    stream.close();
  });

  it('respects retry: and Retry-After', async () => {
    const first = eventSource();
    const busy = (after: string) => () => new Response('busy', { status: 503, headers: { 'retry-after': after } });
    const { stream, requests } = sse([() => first.response, busy('20'), busy(new Date(100_000).toUTCString()), busy('soon'), busy('')]);
    await flush();
    first.write('retry: 9000\n\n');
    await flush();
    first.end();
    await flush();
    await vi.advanceTimersByTimeAsync(8999);
    expect(requests).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(requests).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(requests).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(requests).toHaveLength(3); // At 29 s; the next one waits for the date, 100 s.
    await vi.advanceTimersByTimeAsync(70_999);
    expect(requests).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(requests).toHaveLength(4);
    await vi.advanceTimersByTimeAsync(8000);
    expect(requests).toHaveLength(5);
    stream.close();
  });

  it.each([500, 502, 520, 521, 522, 523, 524, 525, 527, 530])('tries again after a %i', async (status) => {
    const source = eventSource();
    const { stream } = sse([() => new Response(null, { status }), () => source.response]);
    await flush();
    expect(stream.status).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1000);
    expect(stream.status).toBe('open');
    stream.close();
  });

  it.each([
    ['an answer of a server that does not have it', () => new Response(null, { status: 501 }), 501, /answered 501/],
    ['an invalid certificate behind a CDN', () => new Response(null, { status: 526 }), 526, /answered 526/],
    ['a refused request', () => new Response('no', { status: 403 }), 403, /answered 403/],
    ['another content type', () => new Response('<html>'), 200, /not text\/event-stream/],
    ['an answer without a type', () => new Response(null), 200, /not text\/event-stream/],
    ['a fetch that cannot stream', () => ({ ok: true, status: 200, headers: new Headers({ 'content-type': 'text/event-stream' }) }) as Response, 200, /cannot stream/],
    ['a stream answer with no body', () => new Response(null, { headers: { 'content-type': 'text/event-stream' } }), 200, /cannot stream/],
  ])('ends for good on %s', async (_name, answer, status, message) => {
    const { stream, requests, statuses, errors } = sse([answer]);
    await flush();
    expect(stream.status).toBe('failed');
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(StreamResponseError);
    expect(errors[0]).toMatchObject({ status, message: expect.stringMatching(message) as string });
    stream.resume();
    stream.pause();
    stream.close();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(requests).toHaveLength(1);
    expect(statuses).toEqual(['failed']);
  });

  it('gives up after maxAttempts retries', async () => {
    const { stream, requests } = sse([], { backoff: { ...exact, maxAttempts: 2 } });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(requests).toHaveLength(3);
    expect(stream.status).toBe('failed');
  });

  it('close() while open lets go of the connection and says nothing more', async () => {
    const source = eventSource();
    const { stream, events, statuses, requests } = sse([() => source.response]);
    await flush();
    source.write('data: a\n\n');
    await flush();
    stream.close();
    stream.close();
    expect(requests[0]?.signal.aborted).toBe(true);
    source.write('data: late\n\n');
    await flush();
    expect(source.cancelled()).toBe(true);
    expect(events).toEqual(['a']);
    expect(statuses).toEqual(['open', 'closed']);
  });

  it('close() while waiting clears the timer', async () => {
    const { stream, requests } = sse([]);
    await flush();
    expect(stream.status).toBe('waiting');
    stream.close();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(requests).toHaveLength(1);
  });

  it('an answer that arrives after close() is dropped', async () => {
    const slow = deferred<Response>();
    const source = eventSource();
    const { stream, statuses, events } = sse([() => slow.promise]);
    await flush();
    stream.close();
    source.write('data: late\n\n');
    slow.resolve(source.response);
    await flush();
    expect(statuses).toEqual(['closed']);
    expect(events).toEqual([]);
  });

  it('lets go of an answer that arrives after close()', async () => {
    const slow = deferred<Response>();
    const source = eventSource();
    const { stream } = sse([() => slow.promise]);
    await flush();
    stream.close();
    slow.resolve(source.response);
    await flush();
    expect(source.cancelled()).toBe(true);
  });

  it('the signal closes the stream, and close() removes the listener', async () => {
    const { controller, listeners } = countingSignal();
    const first = sse([], { signal: controller.signal });
    first.stream.close();
    expect(listeners()).toBe(0);
    const second = sse([], { signal: controller.signal });
    controller.abort();
    expect(second.stream.status).toBe('closed');
    const third = sse([], { signal: controller.signal });
    await flush();
    expect(third.stream.status).toBe('closed');
    expect(third.requests).toHaveLength(0);
  });

  it('pause() disconnects and resume() connects at once, from the last id', async () => {
    const first = eventSource();
    const second = eventSource();
    const { stream, requests, statuses } = sse([() => first.response, () => second.response]);
    stream.resume(); // Nothing to resume.
    await flush();
    first.write('id: 9\ndata: a\n\n');
    await flush();
    stream.pause();
    stream.pause();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(requests).toHaveLength(1);
    stream.resume();
    await flush();
    expect(requests).toHaveLength(2);
    expect(requests[1]?.headers.get('last-event-id')).toBe('9');
    expect(statuses).toEqual(['open', 'paused', 'connecting', 'open']);
    stream.close();
  });

  it('resume() skips the wait of the backoff, with one attempt alive', async () => {
    const good = eventSource();
    const { stream, requests } = sse([() => { throw new TypeError('x'); }, () => good.response]);
    await flush();
    stream.resume();
    await flush();
    expect(stream.status).toBe('open');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(requests).toHaveLength(2);
    stream.close();
  });

  it('may be paused or closed from its own callbacks', async () => {
    const holder: { stream?: ReturnType<typeof sse>['stream'] } = {};
    const paused = sse([], { onStatus: (status) => { if (status === 'waiting') holder.stream?.pause(); } });
    holder.stream = paused.stream;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(paused.stream.status).toBe('paused');
    holder.stream.resume();
    const again: { stream?: ReturnType<typeof sse>['stream'] } = {};
    const closed = sse([], { onStatus: (status) => { if (status === 'connecting') again.stream?.close(); } });
    again.stream = closed.stream;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(closed.requests).toHaveLength(1);
    paused.stream.close();
  });

  it('reports a callback that throws and goes on', async () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    const source = eventSource();
    const seen: string[] = [];
    const { stream } = sse([() => source.response], { onEvent: (event) => { seen.push(event.data); throw new Error('screen'); } });
    await flush();
    source.write('data: a\n\ndata: b\n\n');
    await flush();
    expect(seen).toEqual(['a', 'b']);
    expect(report).toHaveBeenCalledTimes(2);
    stream.close();
  });

  it('uses the global fetch by default', async () => {
    const send = vi.fn(async () => new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', send);
    const stream = openEventStream(URL_, { onEvent: () => undefined });
    await flush();
    expect(send).toHaveBeenCalledTimes(1);
    expect(stream.status).toBe('failed');
  });
});

describe('time limits', () => {
  it('gives up on an attempt that does not connect, and tries again', async () => {
    const hung = deferred<Response>();
    const late = eventSource();
    const good = eventSource();
    const { stream, requests, errors, statuses } = sse([() => hung.promise, () => good.response], { connectTimeoutMs: 3000 });
    await vi.advanceTimersByTimeAsync(2999);
    expect(stream.status).toBe('connecting');
    await vi.advanceTimersByTimeAsync(1);
    expect(requests[0]?.signal.aborted).toBe(true);
    expect(errors).toEqual([new Error('The connection did not open in 3000 ms')]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(stream.status).toBe('open');
    // The first one answers at last: it is of no use to anyone.
    hung.resolve(late.response);
    await flush();
    expect(late.cancelled()).toBe(true);
    expect(statuses).toEqual(['waiting', 'connecting', 'open']);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(stream.status).toBe('open'); // An open connection has no limit by default.
    stream.close();
  });

  it('waits one minute by default, and forever with 0', async () => {
    const never = () => new Promise<Response>(() => undefined);
    const limited = sse([never]);
    const free = sse([never], { connectTimeoutMs: 0 });
    await vi.advanceTimersByTimeAsync(59_999);
    expect(limited.stream.status).toBe('connecting');
    await vi.advanceTimersByTimeAsync(1);
    expect(limited.stream.status).toBe('waiting');
    expect(free.stream.status).toBe('connecting');
    limited.stream.close();
    free.stream.close();
  });

  it('reopens a silent stream from the last id; a comment is a sign of life', async () => {
    const first = eventSource();
    const second = eventSource();
    const { stream, requests, events, errors } = sse([() => first.response, () => second.response], { idleTimeoutMs: 10_000 });
    await flush();
    first.write('retry: 4000\n\n');
    first.write('id: 7\ndata: a\n\n');
    await vi.advanceTimersByTimeAsync(9000);
    first.write(': ping\n\n');
    await vi.advanceTimersByTimeAsync(9999);
    expect(stream.status).toBe('open');
    await vi.advanceTimersByTimeAsync(1);
    expect(stream.status).toBe('waiting');
    expect(errors).toEqual([new Error('The connection was silent for 10000 ms')]);
    expect(requests[0]?.signal.aborted).toBe(true);
    // The `retry:` of the server still counts.
    await vi.advanceTimersByTimeAsync(3999);
    expect(requests).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(requests[1]?.headers.get('last-event-id')).toBe('7');
    expect(stream.status).toBe('open');
    second.write('data: b\n\n');
    await flush();
    expect(events).toEqual(['a', 'b']);
    second.end();
    await flush();
    expect(stream.status).toBe('waiting');
    stream.close();
  });

  it('pause() and close() let go of a watched connection', async () => {
    const source = eventSource();
    const { stream, events } = sse([() => source.response], { idleTimeoutMs: 10_000 });
    await flush();
    stream.pause();
    expect(vi.getTimerCount()).toBe(0);
    source.write('data: late\n\n');
    await flush();
    expect(source.cancelled()).toBe(true);
    expect(events).toEqual([]);
    stream.close();
  });

  it('closes a silent WebSocket and opens another', async () => {
    const { handle, at, messages } = socket({ idleTimeoutMs: 10_000 });
    await flush();
    at(0).emit('open');
    await vi.advanceTimersByTimeAsync(9000);
    at(0).emit('message', { data: 'a' });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(at(0).closes).toBe(1);
    expect(handle.status).toBe('waiting');
    at(0).emit('message', { data: 'ghost' });
    await vi.advanceTimersByTimeAsync(1000);
    at(1).emit('open');
    expect(handle.status).toBe('open');
    expect(messages).toEqual(['a']);
    handle.close();
  });

  it('refuses a limit that is not a time', () => {
    for (const value of [-1, Number.NaN]) {
      expect(() => sse([], { connectTimeoutMs: value })).toThrow(/connectTimeoutMs/);
      expect(() => sse([], { idleTimeoutMs: value })).toThrow(/idleTimeoutMs/);
    }
  });
});

class FakeSocket {
  static opened: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  closes = 0;
  readonly args: unknown[];
  readonly #listeners = new Map<WebSocketEventType, WebSocketListener>();
  constructor(...args: unknown[]) { this.args = args; FakeSocket.opened.push(this); }
  addEventListener(type: WebSocketEventType, listener: WebSocketListener): void { this.#listeners.set(type, listener); }
  send(data: string): void { this.sent.push(data); }
  close(): void { this.closes += 1; }
  emit(type: WebSocketEventType, event: unknown = {}): void { this.#listeners.get(type)?.(event); }
}

function socket(options: Partial<SocketOptions> = {}) {
  FakeSocket.opened = [];
  const messages: unknown[] = [];
  const statuses: StreamStatus[] = [];
  const errors: unknown[] = [];
  const requests: SocketRequest[] = [];
  const handle = openSocket('wss://api.acme.test/ws', {
    createSocket: (request) => { requests.push(request); return new FakeSocket(); },
    backoff: exact,
    onMessage: (data) => messages.push(data),
    onStatus: (status) => statuses.push(status),
    onError: (error) => errors.push(error),
    ...options,
  });
  return { handle, messages, statuses, errors, requests, at: (index: number) => FakeSocket.opened[index] as FakeSocket };
}

describe('openSocket', () => {
  it('sends only while open, and asks for the headers at each attempt', async () => {
    let token = 1;
    const { handle, requests, at, messages, errors } = socket({ headers: async () => ({ authorization: `Bearer ${token++}` }), protocols: ['v1'] });
    expect(handle.send('early')).toBe(false);
    await flush();
    at(0).emit('open');
    expect(handle.status).toBe('open');
    expect(handle.send('hi')).toBe(true);
    at(0).emit('message', { data: 'yo' });
    at(0).emit('close', { code: 1006, reason: 'lost' });
    await flush();
    expect(handle.send('late')).toBe(false);
    expect(handle.status).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1000);
    expect(requests).toEqual([1, 2].map((n) => ({ url: 'wss://api.acme.test/ws', protocols: ['v1'], headers: { authorization: `Bearer ${n}` } })));
    expect(messages).toEqual(['yo']);
    expect(at(0).sent).toEqual(['hi']);
    expect(errors).toEqual([new Error('The socket closed with code 1006: lost')]);
    handle.close();
    expect(at(1).closes).toBe(1);
  });

  it('ignores the events of a socket it replaced', async () => {
    const { handle, at, messages, statuses } = socket();
    await flush();
    at(0).emit('open');
    handle.pause();
    expect(at(0).closes).toBe(1);
    handle.resume();
    await flush();
    at(1).emit('open');
    at(0).emit('open');
    at(0).emit('message', { data: 'ghost' });
    at(0).emit('close', { code: 1006 });
    await flush();
    expect(messages).toEqual([]);
    expect(handle.send('x')).toBe(true);
    expect(at(1).sent).toEqual(['x']);
    expect(statuses).toEqual(['open', 'paused', 'connecting', 'open']);
    handle.close();
  });

  it('reconnects after a normal close without an error, and stops on a code that a retry cannot fix', async () => {
    const { handle, at, errors } = socket();
    await flush();
    at(0).emit('open');
    at(0).emit('close', { code: 1000 });
    await flush();
    expect(errors).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    at(1).emit('close', {});
    await flush();
    expect(errors).toEqual([new Error('The socket closed')]);
    await vi.advanceTimersByTimeAsync(2000);
    at(2).emit('close', { code: 1008, reason: 'policy' });
    await flush();
    expect(handle.status).toBe('failed');
  });

  it('retries when the socket cannot be opened', async () => {
    const createSocket = vi.fn().mockImplementationOnce(() => { throw new Error('bad'); }).mockImplementation(() => ({ send: vi.fn(), close: vi.fn(), readyState: 0 }));
    const { handle, errors } = socket({ createSocket });
    await flush();
    await vi.advanceTimersByTimeAsync(1000);
    expect(errors).toEqual([new Error('bad'), new TypeError('The socket needs addEventListener')]);
    handle.close();
  });

  it('close() while the headers are pending opens nothing', async () => {
    const gate = deferred<Record<string, string>>();
    const { handle, requests } = socket({ headers: () => gate.promise });
    await flush();
    handle.close();
    gate.resolve({});
    await flush();
    expect(requests).toEqual([]);
  });

  it('close() at any microtask of the opening leaves no socket open and delivers nothing', async () => {
    for (let turns = 0; turns < 12; turns += 1) {
      const { handle, messages } = socket({ headers: () => ({}) });
      for (let turn = 0; turn < turns; turn += 1) await Promise.resolve();
      handle.close();
      await flush();
      for (const opened of FakeSocket.opened) {
        opened.emit('open');
        opened.emit('message', { data: 'late' });
        expect(opened.closes, `after ${turns} turns`).toBe(1);
      }
      expect(messages, `after ${turns} turns`).toEqual([]);
      expect(handle.status).toBe('closed');
      expect(handle.send('x')).toBe(false);
    }
  });

  it('createSocket is not called once close() aborted, at any microtask of the opening', async () => {
    const before: number[] = [];
    for (let turns = 0; turns < 12; turns += 1) {
      const { handle, requests } = socket({ headers: () => ({}) });
      for (let turn = 0; turn < turns; turn += 1) await Promise.resolve();
      before.push(requests.length);
      handle.close();
      await flush();
      expect(requests.length, `after ${turns} turns`).toBe(before[turns]);
    }
    // The turns covered both sides of the call.
    expect([before[0], before[11]]).toEqual([0, 1]);
  });

  it('closes a socket whose createSocket closed the stream', async () => {
    const holder: { handle?: ReturnType<typeof openSocket> } = {};
    const opened = new FakeSocket();
    holder.handle = openSocket('wss://a.test', { onMessage: () => undefined, createSocket: () => { holder.handle?.close(); return opened; } });
    await flush();
    expect(opened.closes).toBe(1);
  });

  it('opens the global WebSocket with the headers as third argument', async () => {
    vi.stubGlobal('WebSocket', FakeSocket);
    FakeSocket.opened = [];
    const handle = openSocket('wss://a.test', { onMessage: () => undefined, headers: () => ({ a: 'b' }) });
    await flush();
    expect(FakeSocket.opened[0]?.args).toEqual(['wss://a.test', [], { headers: { a: 'b' } }]);
    handle.close();
  });

  it('says when the platform has no WebSocket', async () => {
    vi.stubGlobal('WebSocket', undefined);
    const onError = vi.fn();
    const handle = openSocket('wss://a.test', { onMessage: () => undefined, onError });
    await flush();
    expect(onError).toHaveBeenCalledWith(new Error('WebSocket is not available; pass createSocket'));
    handle.close();
  });
});

describe('pauseInBackground', () => {
  function appState(currentState?: string) {
    let listener: ((state: string) => void) | undefined;
    return {
      ...(currentState === undefined ? {} : { currentState }),
      addEventListener: (_type: 'change', next: (state: string) => void) => { listener = next; return { remove: () => { listener = undefined; } }; },
      emit: (state: string) => listener?.(state),
    };
  }

  it('pauses in the background, resumes when active and ignores inactive', () => {
    const state = appState('active');
    const streams = [1, 2].map(() => ({ pause: vi.fn(), resume: vi.fn() }));
    const stop = pauseInBackground(state, ...streams);
    state.emit('inactive');
    for (const stream of streams) expect(stream.pause).not.toHaveBeenCalled();
    state.emit('background');
    state.emit('active');
    stop();
    state.emit('background');
    for (const stream of streams) {
      expect(stream.pause).toHaveBeenCalledTimes(1);
      expect(stream.resume).toHaveBeenCalledTimes(1);
    }
  });

  it('pauses at once in an app that starts in the background', () => {
    const stream = { pause: vi.fn(), resume: vi.fn() };
    pauseInBackground(appState('background'), stream)();
    expect(stream.pause).toHaveBeenCalledTimes(1);
  });
});

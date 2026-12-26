import { createApp, createModule } from '@tupik/core';
import type { WebSocketEventType, WebSocketListener } from '@tupik/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSession, openEventStream, openSocket, StreamResponseError } from '../index.js';
import type { SessionTokens, StreamStatus } from '../index.js';
import { eventSource, fakeStore, flush } from './support.js';

const BASE = 'https://api.acme.test';

beforeEach(() => void vi.useFakeTimers({ now: 0 }));
afterEach(() => {
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

/** A signed-in session over one Tupik app. `refreshes` are the answers of `/refresh`, in order. */
async function signedIn(refreshes: readonly (() => Response)[], first: SessionTokens) {
  const source = eventSource();
  const answers = [...refreshes];
  const renewals: string[] = [];
  const tokens: (string | null)[] = [];
  const app = createApp({
    authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'Bearer new' ? { id: 'ana' } : null),
  }).register(
    createModule('/refresh', { access: 'public' }).post('/', {
      handler: (ctx) => {
        renewals.push(ctx.req.headers.get('x-refresh-token') ?? '');
        return answers.shift()?.() ?? new Response(null, { status: 503 });
      },
    }),
    createModule('/events', { access: 'authenticated' }).get('/', { handler: () => source.response }),
  );
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    if (request.url.endsWith('/events')) tokens.push(request.headers.get('authorization'));
    return app.fetch(request);
  }) as typeof fetch;

  const session = createSession({
    baseUrl: BASE,
    store: fakeStore(),
    fetch: send,
    onError: () => undefined,
    refresh: async ({ refreshToken = '' }) => {
      const response = await send(`${BASE}/refresh`, { method: 'POST', headers: { 'x-refresh-token': refreshToken } });
      if (response.ok) return (await response.json()) as SessionTokens;
      if (response.status === 401) return null;
      throw new Error(`The refresh answered ${response.status}`);
    },
  });
  await session.signIn(first);
  return { session, source, renewals, tokens };
}

/** The same session with an event stream. */
async function setup(refreshes: readonly (() => Response)[], first: SessionTokens = { accessToken: 'old', refreshToken: 'r1' }) {
  const { session, source, renewals, tokens } = await signedIn(refreshes, first);
  const statuses: StreamStatus[] = [];
  const errors: unknown[] = [];
  const events: string[] = [];
  const stream = openEventStream(`${BASE}/events`, {
    fetch: session.fetch,
    backoff: { random: () => 1 },
    onEvent: (event) => events.push(event.data),
    onStatus: (status) => statuses.push(status),
    onError: (error) => errors.push(error),
  });
  await flush();
  return { session, stream, source, statuses, errors, events, renewals, tokens };
}

const busy = () => new Response('busy', { status: 503 });
const renewed = () => Response.json({ accessToken: 'new', refreshToken: 'r2' });

it('a refresh that fails for a while does not end the stream: it comes back with the new token', async () => {
  const { session, stream, source, statuses, errors, events, renewals, tokens } = await setup([busy, busy, renewed]);
  expect(stream.status).toBe('waiting');
  expect(session.getStatus()).toBe('signed-in');
  await vi.advanceTimersByTimeAsync(1000);
  expect(stream.status).toBe('waiting');
  await vi.advanceTimersByTimeAsync(2000);
  expect(stream.status).toBe('open');
  source.write('data: hello\n\n');
  await flush();
  expect(events).toEqual(['hello']);
  expect(tokens).toEqual(['Bearer old', 'Bearer old', 'Bearer old', 'Bearer new']);
  expect(renewals).toEqual(['r1', 'r1', 'r1']);
  expect(errors).toEqual([new Error('The refresh answered 503'), new Error('The refresh answered 503')]);
  expect(statuses).toEqual(['waiting', 'connecting', 'waiting', 'connecting', 'open']);
  expect(session.getStatus()).toBe('signed-in');
  stream.close();
});

it('the same with a token that expired in the background: resume() connects once the refresh answers', async () => {
  const { session, stream } = await setup([busy, busy, renewed], { accessToken: 'old', refreshToken: 'r1', expiresAt: 1 });
  expect(stream.status).toBe('waiting');
  stream.pause();
  stream.resume();
  await flush();
  expect(stream.status).toBe('open');
  expect(await session.accessToken()).toBe('new');
  stream.close();
});

it('a refused refresh ends the session and the stream', async () => {
  const { session, stream, errors, renewals } = await setup([() => new Response(null, { status: 401 })]);
  expect(session.getStatus()).toBe('signed-out');
  expect(stream.status).toBe('failed');
  expect(errors).toEqual([expect.any(StreamResponseError)]);
  expect(errors[0]).toMatchObject({ status: 401 });
  await vi.advanceTimersByTimeAsync(600_000);
  expect(renewals).toHaveLength(1);
});

it('a renewed token that is refused too ends the stream: another attempt would get the same answer', async () => {
  const { session, stream, errors, tokens } = await setup([() => Response.json({ accessToken: 'other' })]);
  expect(tokens).toEqual(['Bearer old', 'Bearer other']);
  expect(stream.status).toBe('failed');
  expect(errors[0]).toMatchObject({ status: 401 });
  expect(session.getStatus()).toBe('signed-in');
});

it('a sign-out while the stream waits for the refresh ends it at the next attempt', async () => {
  const { session, stream, tokens } = await setup([busy]);
  expect(stream.status).toBe('waiting');
  await session.signOut();
  await vi.advanceTimersByTimeAsync(1000);
  expect(tokens).toEqual(['Bearer old', null]);
  expect(stream.status).toBe('failed');
});

it('a WebSocket never shows an expired token: it waits for the refresh and comes back with the new one', async () => {
  const { session, renewals } = await signedIn([busy, busy, busy, renewed], { accessToken: 'old', refreshToken: 'r1', expiresAt: 40_000 });
  const handshakes: (string | undefined)[] = [];
  const statuses: StreamStatus[] = [];
  const errors: unknown[] = [];
  const messages: unknown[] = [];
  let emit: (type: WebSocketEventType, event?: unknown) => void = () => undefined;
  const socket = openSocket('wss://api.acme.test/ws', {
    headers: () => session.headers(),
    backoff: { random: () => 1 },
    onMessage: (data) => messages.push(data),
    onStatus: (status) => statuses.push(status),
    onError: (error) => errors.push(error),
    // The server accepts every handshake, then closes with 1008 the ones whose token is not good.
    createSocket: ({ headers }) => {
      const listeners = new Map<WebSocketEventType, WebSocketListener>();
      const own = (type: WebSocketEventType, event: unknown = {}): void => listeners.get(type)?.(event);
      const good = headers.authorization === 'Bearer new' || (headers.authorization === 'Bearer old' && Date.now() < 40_000);
      handshakes.push(headers.authorization);
      emit = own;
      queueMicrotask(() => {
        own('open');
        if (!good) own('close', { code: 1008, reason: 'token' });
      });
      return { readyState: 1, send: () => undefined, close: () => undefined, addEventListener: (type, listener) => void listeners.set(type, listener) };
    },
  });
  await flush();
  expect(socket.status).toBe('open');

  await vi.advanceTimersByTimeAsync(39_000);
  emit('close', { code: 1006 });
  await vi.advanceTimersByTimeAsync(1000); // 40 s: the token has just expired, and the refresh is down.
  expect(socket.status).toBe('waiting');
  expect(session.getStatus()).toBe('signed-in');
  await vi.advanceTimersByTimeAsync(2000);
  expect(socket.status).toBe('waiting');
  await vi.advanceTimersByTimeAsync(4000);
  expect(socket.status).toBe('waiting');
  await vi.advanceTimersByTimeAsync(8000);
  expect(socket.status).toBe('open');
  emit('message', { data: 'hello' });

  expect(messages).toEqual(['hello']);
  expect(handshakes).toEqual(['Bearer old', 'Bearer new']);
  expect(renewals).toEqual(['r1', 'r1', 'r1', 'r1']);
  expect(errors).toEqual([new Error('The socket closed with code 1006'), ...Array.from({ length: 3 }, () => new Error('The refresh answered 503'))]);
  expect(statuses).not.toContain('failed');
  expect(session.getStatus()).toBe('signed-in');
  socket.close();
});

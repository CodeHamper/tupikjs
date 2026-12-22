import { afterEach, describe, expect, it, vi } from 'vitest';
import * as client from '../client.js';
import { errorEndpoint, reportErrors } from '../error-report.js';
import * as pages from '../index.js';

const DSN = 'https://abc123@errors.example.test/42';
const STORE = 'https://errors.example.test/api/42/store/?sentry_key=abc123';
const PAGE = 'https://site.example.test/docs/?q=1';

type Listener = (event: unknown) => void;

/** The slice of `window` the helper touches: the two listeners and the address of the page. */
function fakeWindow() {
  const listeners = new Map<string, Set<Listener>>();
  return {
    location: { href: PAGE },
    addEventListener: vi.fn((type: string, listener: Listener) => {
      const set = listeners.get(type) ?? new Set<Listener>();
      set.add(listener);
      listeners.set(type, set);
    }),
    removeEventListener: vi.fn((type: string, listener: Listener) => {
      listeners.get(type)?.delete(listener);
    }),
    dispatch(type: string, event: unknown): void {
      for (const listener of [...(listeners.get(type) ?? [])]) listener(event);
    },
    count: (type: string): number => listeners.get(type)?.size ?? 0,
  };
}

interface Sent {
  readonly url: string;
  readonly init: RequestInit;
  readonly body: Record<string, unknown>;
}

function setup(fetchImpl: () => Promise<unknown> = () => Promise.resolve({ ok: true })) {
  const win = fakeWindow();
  const fetchMock = vi.fn((_url: string, _init: RequestInit) => fetchImpl());
  vi.stubGlobal('window', win);
  vi.stubGlobal('fetch', fetchMock);
  const sent = (): Sent[] =>
    fetchMock.mock.calls.map(([url, init]) => ({ url, init, body: JSON.parse(String(init.body)) as Record<string, unknown> }));
  return { win, fetchMock, sent };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('errorEndpoint', () => {
  it('builds the store address of the project, with the public key in the query', () => {
    expect(errorEndpoint(DSN)).toBe(STORE);
  });

  it('encodes the key', () => {
    expect(errorEndpoint('https://a%2Bb@errors.example.test/7')).toBe('https://errors.example.test/api/7/store/?sentry_key=a%2Bb');
  });

  it('keeps the port and a path prefix of the DSN', () => {
    expect(errorEndpoint('http://k@localhost:9000/1')).toBe('http://localhost:9000/api/1/store/?sentry_key=k');
    expect(errorEndpoint('https://k@errors.example.test/collector/9')).toBe('https://errors.example.test/collector/api/9/store/?sentry_key=k');
  });

  it('uses the endpoint override as the base', () => {
    expect(errorEndpoint(DSN, 'https://relay.example.test')).toBe('https://relay.example.test/api/42/store/?sentry_key=abc123');
    expect(errorEndpoint(DSN, 'https://relay.example.test/in/')).toBe('https://relay.example.test/in/api/42/store/?sentry_key=abc123');
  });

  it('throws a TypeError that names the format when the DSN has no key', () => {
    expect(() => errorEndpoint('https://errors.example.test/42')).toThrow(TypeError);
    expect(() => errorEndpoint('https://errors.example.test/42')).toThrow('https://<key>@<host>/<projectId>');
  });

  it('throws when the project id is empty', () => {
    expect(() => errorEndpoint('https://abc123@errors.example.test')).toThrow(TypeError);
    expect(() => errorEndpoint('https://abc123@errors.example.test/')).toThrow(TypeError);
    expect(() => errorEndpoint('https://abc123@errors.example.test/42/')).toThrow(TypeError);
  });

  it('throws a TypeError for something that is not a URL', () => {
    expect(() => errorEndpoint('not a dsn')).toThrow(TypeError);
    expect(() => errorEndpoint('')).toThrow('https://<key>@<host>/<projectId>');
    expect(() => errorEndpoint('ftp://abc123@errors.example.test/42')).toThrow(TypeError);
    expect(() => errorEndpoint('https://%zz@errors.example.test/42')).toThrow(TypeError);
  });

  it('throws a TypeError for an endpoint override that is not an http(s) URL', () => {
    expect(() => errorEndpoint(DSN, '/errors')).toThrow(TypeError);
    expect(() => errorEndpoint(DSN, 'ftp://relay.example.test')).toThrow('endpoint');
  });
});

describe('reportErrors', () => {
  it('is exported from the package index and from the client entry', () => {
    expect(pages.reportErrors).toBe(reportErrors);
    expect(pages.errorEndpoint).toBe(errorEndpoint);
    expect(client.reportErrors).toBe(reportErrors);
    expect(client.errorEndpoint).toBe(errorEndpoint);
  });

  it('installs one listener for errors and one for unhandled rejections', () => {
    const { win, fetchMock } = setup();
    reportErrors({ dsn: DSN });
    expect(win.count('error')).toBe(1);
    expect(win.count('unhandledrejection')).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts an error event once, as JSON, with the message and the address of the page', () => {
    const { win, sent } = setup();
    reportErrors({ dsn: DSN });
    const error = new RangeError('boom');
    win.dispatch('error', { message: 'Uncaught RangeError: boom', error });

    const calls = sent();
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe(STORE);
    expect(call?.init).toMatchObject({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      keepalive: true,
      mode: 'cors',
      credentials: 'omit',
    });
    expect(call?.body).toMatchObject({
      platform: 'javascript',
      level: 'error',
      message: 'Uncaught RangeError: boom',
      exception: { values: [{ type: 'RangeError', value: 'Uncaught RangeError: boom' }] },
      request: { url: 'https://site.example.test/docs/' },
      tags: { source: 'window.onerror' },
      extra: { stacktrace: error.stack },
    });
    expect(typeof call?.body.timestamp).toBe('number');
  });

  it('reports an error event that carries no error object, without a stack', () => {
    const { win, sent } = setup();
    reportErrors({ dsn: DSN });
    win.dispatch('error', { message: '' });
    const body = sent()[0]?.body;
    expect(body).toMatchObject({ message: 'Script error', exception: { values: [{ type: 'Error', value: 'Script error' }] } });
    expect(body).not.toHaveProperty('extra');
  });

  it('posts to the endpoint override', () => {
    const { win, sent } = setup();
    reportErrors({ dsn: DSN, endpoint: 'https://relay.example.test' });
    win.dispatch('error', { message: 'x' });
    expect(sent()[0]?.url).toBe('https://relay.example.test/api/42/store/?sentry_key=abc123');
  });

  it('posts an unhandled rejection of an Error with its message and stack', () => {
    const { win, sent } = setup();
    reportErrors({ dsn: DSN });
    const reason = new TypeError('no such thing');
    win.dispatch('unhandledrejection', { reason });
    const calls = sent();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.body).toMatchObject({
      message: 'no such thing',
      level: 'error',
      exception: { values: [{ type: 'TypeError', value: 'no such thing' }] },
      request: { url: 'https://site.example.test/docs/' },
      tags: { source: 'unhandledrejection' },
      extra: { stacktrace: reason.stack },
    });
  });

  it('posts an unhandled rejection of any other value as its string', () => {
    const { win, sent } = setup();
    reportErrors({ dsn: DSN });
    win.dispatch('unhandledrejection', { reason: 404 });
    win.dispatch('unhandledrejection', { reason: Object.create(null) });
    const bodies = sent().map((call) => call.body);
    expect(bodies[0]).toMatchObject({ message: '404', exception: { values: [{ type: 'UnhandledRejection', value: '404' }] } });
    expect(bodies[0]).not.toHaveProperty('extra');
    // A value that cannot be turned into a string is still reported, and the listener does not throw.
    expect(bodies[1]).toMatchObject({ message: 'Unhandled rejection' });
  });

  it('ignores the same message from the same source within two seconds', () => {
    vi.useFakeTimers();
    const { win, fetchMock } = setup();
    reportErrors({ dsn: DSN });
    win.dispatch('error', { message: 'loop' });
    win.dispatch('error', { message: 'loop' });
    vi.advanceTimersByTime(1999);
    win.dispatch('error', { message: 'loop' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Another message, or the same one from the other source, is a different event.
    win.dispatch('error', { message: 'other' });
    win.dispatch('unhandledrejection', { reason: 'loop' });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    vi.advanceTimersByTime(1);
    win.dispatch('error', { message: 'loop' });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('removes exactly its two listeners on detach', () => {
    const { win, fetchMock } = setup();
    const detach = reportErrors({ dsn: DSN });
    const added = win.addEventListener.mock.calls;
    detach();
    expect(win.removeEventListener.mock.calls).toEqual(added);
    expect(win.count('error')).toBe(0);
    expect(win.count('unhandledrejection')).toBe(0);
    win.dispatch('error', { message: 'late' });
    win.dispatch('unhandledrejection', { reason: new Error('late') });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('installs nothing when disabled, even with an empty DSN', () => {
    const { win, fetchMock } = setup();
    const detach = reportErrors({ dsn: '', enabled: false });
    expect(win.addEventListener).not.toHaveBeenCalled();
    win.dispatch('error', { message: 'x' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(() => detach()).not.toThrow();
    expect(win.removeEventListener).not.toHaveBeenCalled();
  });

  it('throws for a malformed DSN when it would install', () => {
    const { win } = setup();
    expect(() => reportErrors({ dsn: 'nope' })).toThrow(TypeError);
    expect(win.addEventListener).not.toHaveBeenCalled();
  });

  it('does not throw and leaves no rejection behind when the post fails', async () => {
    const rejections: unknown[] = [];
    const onRejection = (reason: unknown): void => void rejections.push(reason);
    process.on('unhandledRejection', onRejection);
    try {
      const { win, fetchMock } = setup(() => Promise.reject(new Error('offline')));
      reportErrors({ dsn: DSN });
      expect(() => win.dispatch('error', { message: 'x' })).not.toThrow();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(rejections).toEqual([]);
    } finally {
      process.off('unhandledRejection', onRejection);
    }
  });

  it('does not throw when fetch itself throws', () => {
    const { win } = setup();
    vi.stubGlobal('fetch', () => {
      throw new Error('blocked');
    });
    reportErrors({ dsn: DSN });
    expect(() => win.dispatch('error', { message: 'x' })).not.toThrow();
    expect(() => win.dispatch('unhandledrejection', { reason: new Error('y') })).not.toThrow();
  });

  it('caps the message and the stack it sends', () => {
    const { win, sent } = setup();
    reportErrors({ dsn: DSN });
    const error = new Error('big');
    error.stack = 's'.repeat(50_000);
    win.dispatch('error', { message: 'm'.repeat(5000), error });
    const body = sent()[0]?.body as { message: string; extra: { stacktrace: string } };
    expect(body.message).toHaveLength(1024);
    expect(body.extra.stacktrace).toHaveLength(8192);
  });

  it('installs nothing where there is no window', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(typeof window).toBe('undefined');
    const detach = reportErrors({ dsn: DSN });
    expect(() => detach()).not.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('reportErrors and URLs in the event', () => {
  const SECRET_PAGE = 'https://site.example.test/reset?token=SECRET#access_token=SECRET';

  function setupAt(href: string) {
    const env = setup();
    env.win.location.href = href;
    return env;
  }

  it('sends the address without its query and fragment by default', () => {
    const { win, sent } = setupAt(SECRET_PAGE);
    reportErrors({ dsn: DSN });
    win.dispatch('error', { message: 'x' });
    expect(sent()[0]?.body).toMatchObject({ request: { url: 'https://site.example.test/reset' } });
  });

  it('never sends the SECRET of a query or a fragment anywhere in the payload', () => {
    const { win, sent } = setupAt(SECRET_PAGE);
    reportErrors({ dsn: DSN });
    const error = new TypeError('fetch failed at https://api.example.test/v1/me?token=SECRET#access_token=SECRET');
    error.stack = [
      'TypeError: fetch failed',
      '    at load (https://site.example.test/assets/app.js?token=SECRET#access_token=SECRET:10:5)',
      '    at go (https://site.example.test/assets/app.js:12:3)',
    ].join('\n');
    win.dispatch('error', { message: 'Uncaught TypeError: fetch failed at https://site.example.test/hook?token=SECRET', error });
    win.dispatch('unhandledrejection', { reason: error });

    const calls = sent();
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(JSON.stringify(call.body)).not.toContain('SECRET');
      expect(call.url).not.toContain('SECRET');
    }
  });

  it('keeps the line and column of a stack frame after its query is removed', () => {
    const { win, sent } = setupAt(SECRET_PAGE);
    reportErrors({ dsn: DSN });
    const error = new Error('x');
    error.stack = 'Error: x\n    at f (https://site.example.test/assets/app.js?v=SECRET:10:5)';
    win.dispatch('error', { message: 'x', error });
    expect(sent()[0]?.body).toMatchObject({ extra: { stacktrace: 'Error: x\n    at f (https://site.example.test/assets/app.js:10:5)' } });
  });

  it('removes a relative address with a query from the message', () => {
    const { win, sent } = setupAt(SECRET_PAGE);
    reportErrors({ dsn: DSN });
    win.dispatch('error', { message: 'Failed to load /api/session?token=SECRET#x' });
    expect(sent()[0]?.body).toMatchObject({ message: 'Failed to load /api/session' });
  });

  it('keeps the query of the address and of the text with includeQuery, and still drops the fragment', () => {
    const { win, sent } = setupAt(SECRET_PAGE);
    reportErrors({ dsn: DSN, includeQuery: true });
    const error = new Error('at https://site.example.test/reset?step=2#access_token=SECRET');
    win.dispatch('error', { message: 'at https://site.example.test/reset?step=2#access_token=SECRET', error });
    const body = sent()[0]?.body;
    expect(body).toMatchObject({ request: { url: 'https://site.example.test/reset?token=SECRET' }, message: 'at https://site.example.test/reset?step=2' });
    expect(JSON.stringify(body)).not.toContain('access_token');
  });

  it('sends a page address without a query or fragment unchanged', () => {
    const { win, sent } = setupAt('https://site.example.test/docs/');
    reportErrors({ dsn: DSN });
    win.dispatch('error', { message: 'x' });
    expect(sent()[0]?.body).toMatchObject({ request: { url: 'https://site.example.test/docs/' } });
  });

  it('keeps a message without any address unchanged', () => {
    const { win, sent } = setupAt(SECRET_PAGE);
    reportErrors({ dsn: DSN });
    win.dispatch('error', { message: 'Unexpected token } in JSON at position 4' });
    expect(sent()[0]?.body).toMatchObject({ message: 'Unexpected token } in JSON at position 4' });
  });

  it('drops the query and fragment of the collector address given as endpoint', () => {
    const { win, sent } = setup();
    reportErrors({ dsn: DSN, endpoint: 'https://relay.example.test/base?token=SECRET#access_token=SECRET' });
    win.dispatch('error', { message: 'x' });
    expect(sent()[0]?.url).toBe('https://relay.example.test/base/api/42/store/?sentry_key=abc123');
  });
});

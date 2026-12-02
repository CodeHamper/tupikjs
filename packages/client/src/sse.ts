export interface SseEvent { event: string; data: string; id?: string; retry?: number; }

/** Maximum bytes retained for one unterminated line; a longer line is rejected. */
export const SSE_MAX_LINE_LENGTH = 1024 * 1024; // 1 MiB
/** Maximum accumulated bytes for one event's fields (e.g. multi-line `data`); a larger event is rejected. */
export const SSE_MAX_EVENT_SIZE = 1024 * 1024; // 1 MiB

/** Thrown when a line or event exceeds {@link SSE_MAX_LINE_LENGTH}/{@link SSE_MAX_EVENT_SIZE}. */
export class SseOverflowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SseOverflowError';
  }
}

interface Pending { event: string; data: string[]; id: string | undefined; retry: number | undefined; size: number; }

function dispatch(pending: Pending): SseEvent | undefined {
  if (pending.data.length === 0) return undefined;
  const event: SseEvent = { event: pending.event === '' ? 'message' : pending.event, data: pending.data.join('\n') };
  if (pending.id !== undefined) event.id = pending.id;
  if (pending.retry !== undefined) event.retry = pending.retry;
  return event;
}

function handleLine(line: string, pending: Pending): void {
  if (line === '') return;
  if (line.startsWith(':')) return;
  const colon = line.indexOf(':');
  const field = colon === -1 ? line : line.slice(0, colon);
  let value = colon === -1 ? '' : line.slice(colon + 1);
  if (value.startsWith(' ')) value = value.slice(1);
  if (field === 'event') pending.event = value;
  else if (field === 'data') pending.data.push(value);
  else if (field === 'id') pending.id = value;
  else if (field === 'retry') { const n = Number(value); if (!Number.isNaN(n)) pending.retry = n; }
}

/** `id`/`retry` of a frame without `data`: no event is dispatched, but the WHATWG spec still applies them. */
export interface SseControl { id?: string; retry?: number; }

export interface SseStreamOptions {
  /** Called for a frame that carries `id` or `retry` but no `data` (e.g. `retry: 3000` sent on connect). */
  onControl?: (control: SseControl) => void;
}

function control(pending: Pending): SseControl | undefined {
  if (pending.data.length > 0 || (pending.id === undefined && pending.retry === undefined)) return undefined;
  const fields: SseControl = {};
  if (pending.id !== undefined) fields.id = pending.id;
  if (pending.retry !== undefined) fields.retry = pending.retry;
  return fields;
}

function reset(pending: Pending): void { pending.event = ''; pending.data = []; pending.id = undefined; pending.retry = undefined; pending.size = 0; }

/**
 * Parses a Server-Sent Events byte stream. Buffering is bounded: a single
 * line longer than {@link SSE_MAX_LINE_LENGTH}, or an event whose accumulated
 * fields exceed {@link SSE_MAX_EVENT_SIZE}, rejects with
 * {@link SseOverflowError} and the underlying reader is cancelled; memory
 * never grows unbounded. As the WHATWG SSE spec requires, an event whose
 * terminating blank line never arrives is discarded at end-of-stream, and a
 * frame with `id`/`retry` but no `data` yields nothing but goes to `onControl`.
 */
export async function* streamSse(body: ReadableStream<Uint8Array>, options: SseStreamOptions = {}): AsyncGenerator<SseEvent> {
  const decoder = new TextDecoder();
  const pending: Pending = { event: '', data: [], id: undefined, retry: undefined, size: 0 };
  let buffer = '';
  const reader = body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      // Bounded partial line: reject before scanning instead of growing without limit.
      if (buffer.indexOf('\n') === -1 && buffer.length > SSE_MAX_LINE_LENGTH) {
        throw new SseOverflowError('SSE line exceeds ' + SSE_MAX_LINE_LENGTH + ' bytes');
      }
      let newlineIndex = buffer.indexOf('\n');
      while (newlineIndex !== -1) {
        let line = buffer.slice(0, newlineIndex);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        buffer = buffer.slice(newlineIndex + 1);
        if (line.length > SSE_MAX_LINE_LENGTH) throw new SseOverflowError('SSE line exceeds ' + SSE_MAX_LINE_LENGTH + ' bytes');
        if (line === '') {
          const event = dispatch(pending);
          const fields = control(pending);
          if (fields !== undefined) options.onControl?.(fields);
          reset(pending);
          if (event !== undefined) yield event;
        } else {
          handleLine(line, pending);
          pending.size += line.length;
          if (pending.size > SSE_MAX_EVENT_SIZE) throw new SseOverflowError('SSE event exceeds ' + SSE_MAX_EVENT_SIZE + ' bytes');
        }
        newlineIndex = buffer.indexOf('\n');
      }
      // After consuming complete lines, re-check any unterminated partial line.
      if (buffer.indexOf('\n') === -1 && buffer.length > SSE_MAX_LINE_LENGTH) {
        throw new SseOverflowError('SSE line exceeds ' + SSE_MAX_LINE_LENGTH + ' bytes');
      }
    }
  } finally {
    // Stop pulling from the source on any exit (end, consumer break, overflow).
    reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

/** Reconnection policy for {@link connectSse}. */
export interface SseReconnectOptions {
  /** Delay before reconnecting until the server sends `retry:` (with or without data). Default 3000 ms. */
  delayMs?: number;
  /** Consecutive reconnects without a received event before giving up. Default unlimited. */
  maxAttempts?: number;
}

export interface SseConnectOptions {
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
  /** Ends the stream (quietly) and stops reconnecting. */
  signal?: AbortSignal;
  /** Initial `Last-Event-ID`, e.g. persisted from an earlier session. */
  lastEventId?: string;
  /** Off by default. When on, a dropped connection is reopened with `Last-Event-ID`. */
  reconnect?: boolean | SseReconnectOptions;
}

function waitFor(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => { clearTimeout(timer); signal?.removeEventListener('abort', done); resolve(); };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });
}

/**
 * Opens an SSE stream with `fetch` (so headers and credentials work, unlike
 * `EventSource`) and yields its events. An HTTP error or a response that is
 * not `text/event-stream` throws and is never retried. With `reconnect`, a
 * network failure or end of stream reopens the connection after the server's
 * `retry:` delay, sending the last seen `id` as `Last-Event-ID`.
 */
export async function* connectSse(url: string, options: SseConnectOptions = {}): AsyncGenerator<SseEvent> {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const reconnect = options.reconnect === true ? {} : options.reconnect === false ? undefined : options.reconnect;
  const maxAttempts = reconnect?.maxAttempts ?? Infinity;
  const signal = options.signal;
  // A function, not a narrowed read: the signal can flip while awaiting.
  const aborted = (): boolean => signal?.aborted === true;
  let delay = reconnect?.delayMs ?? 3000;
  let lastEventId = options.lastEventId;
  let attempts = 0;

  while (!aborted()) {
    const headers = new Headers(options.headers);
    headers.set('accept', 'text/event-stream');
    if (lastEventId !== undefined) headers.set('last-event-id', lastEventId);
    const init: RequestInit = { headers };
    if (signal !== undefined) init.signal = signal;
    if (options.credentials !== undefined) init.credentials = options.credentials;
    let lastError: unknown;
    try {
      const response = await fetchImpl(new Request(url, init));
      if (!response.ok) throw new Error('SSE request failed with status ' + response.status);
      if (!(response.headers.get('content-type') ?? '').includes('text/event-stream') || response.body === null) {
        throw new Error('SSE response is not text/event-stream');
      }
      const apply = (fields: SseControl): void => {
        if (fields.id !== undefined) lastEventId = fields.id;
        if (fields.retry !== undefined) delay = fields.retry;
      };
      try {
        for await (const event of streamSse(response.body, { onControl: apply })) {
          attempts = 0;
          apply(event);
          yield event;
        }
      } catch (error) {
        if (error instanceof SseOverflowError) throw error;
        lastError = error;
      }
    } catch (error) {
      if (aborted()) return;
      // Only failures before a response (network) are retryable; HTTP/content-type errors are final.
      if (!(error instanceof TypeError) || reconnect === undefined) throw error;
      lastError = error;
    }
    if (aborted() || reconnect === undefined) {
      if (lastError !== undefined && !aborted()) throw lastError;
      return;
    }
    attempts += 1;
    if (attempts > maxAttempts) throw lastError ?? new Error('SSE reconnect attempts exhausted');
    await waitFor(delay, signal);
  }
}

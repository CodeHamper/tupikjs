import { holdRequest } from './hold-request.js';
import { assertReconnectNumber, clampDelay } from './reconnect-delay.js';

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

/** `id`/`retry` of a frame without `data`: no event is dispatched, but the WHATWG spec still applies them. */
export interface SseControl { id?: string; retry?: number; }

interface Pending {
  event: string;
  data: string[];
  size: number;
  /** `id`/`retry` set by the current frame only (what `onControl` reports). */
  frame: SseControl;
  /** Last event ID: the spec keeps it across events, so every later event carries it. */
  id: string | undefined;
  /** Reconnection time from the last `retry:` frame, kept across events too. */
  retry: number | undefined;
}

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
  else if (field === 'id') {
    pending.id = value;
    pending.frame.id = value;
  } else if (field === 'retry') {
    // WHATWG: only an all-digit value is a retry; anything else (empty, negative, fractional) is ignored.
    if (/^\d+$/.test(value)) {
      pending.retry = Number(value);
      pending.frame.retry = pending.retry;
    }
  }
}

/** Index and length of the first line break at or after `from`: CRLF, LF or a lone CR (WHATWG). */
function findLineBreak(text: string, from: number): [index: number, length: number] | undefined {
  for (let index = from; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code === 10) return [index, 1];
    if (code === 13) return [index, text.charCodeAt(index + 1) === 10 ? 2 : 1];
  }
  return undefined;
}

export interface SseStreamOptions {
  /** Called for a frame that carries `id` or `retry` but no `data` (e.g. `retry: 3000` sent on connect). */
  onControl?: (control: SseControl) => void;
}

function control(pending: Pending): SseControl | undefined {
  if (pending.data.length > 0 || (pending.frame.id === undefined && pending.frame.retry === undefined)) return undefined;
  return { ...pending.frame };
}

/** Ends a frame. `id` and `retry` are not cleared: they persist for the following events. */
function reset(pending: Pending): void { pending.event = ''; pending.data = []; pending.size = 0; pending.frame = {}; }

/**
 * Parses a Server-Sent Events byte stream. Buffering is bounded: a single
 * line longer than {@link SSE_MAX_LINE_LENGTH}, or an event whose accumulated
 * fields exceed {@link SSE_MAX_EVENT_SIZE}, rejects with
 * {@link SseOverflowError} and the underlying reader is cancelled; memory
 * never grows unbounded. As the WHATWG SSE spec requires, an event whose
 * terminating blank line never arrives is discarded at end-of-stream, and a
 * frame with `id`/`retry` but no `data` yields nothing but goes to `onControl`.
 * Lines end with CRLF, LF or a lone CR; a CRLF split across two chunks counts once.
 * `id` and `retry` persist: every event carries the last ones seen.
 */
export async function* streamSse(body: ReadableStream<Uint8Array>, options: SseStreamOptions = {}): AsyncGenerator<SseEvent> {
  const decoder = new TextDecoder();
  const pending: Pending = { event: '', data: [], size: 0, frame: {}, id: undefined, retry: undefined };
  let buffer = '';
  // A CR that ended a line at a chunk's end: a LF starting the next chunk is part of that same break.
  let skipLeadingLf = false;
  const reader = body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      let text = decoder.decode(value, { stream: true });
      if (skipLeadingLf && text !== '') {
        skipLeadingLf = false;
        if (text.startsWith('\n')) text = text.slice(1);
      }
      buffer += text;
      let start = 0;
      let lineBreak = findLineBreak(buffer, start);
      while (lineBreak !== undefined) {
        const [index, length] = lineBreak;
        const line = buffer.slice(start, index);
        if (length === 1 && index === buffer.length - 1 && buffer[index] === '\r') skipLeadingLf = true;
        start = index + length;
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
        lineBreak = findLineBreak(buffer, start);
      }
      buffer = buffer.slice(start);
      // Bounded partial line: what is left has no line break, so it must stay under the limit.
      if (buffer.length > SSE_MAX_LINE_LENGTH) throw new SseOverflowError('SSE line exceeds ' + SSE_MAX_LINE_LENGTH + ' bytes');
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
    // clampDelay: a server `retry: 0` must not turn reconnection into a busy loop.
    const timer = setTimeout(done, clampDelay(ms));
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
  assertReconnectNumber('delayMs', reconnect?.delayMs);
  assertReconnectNumber('maxAttempts', reconnect?.maxAttempts);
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
    let release: (() => void) | undefined;
    try {
      const request = new Request(url, init);
      if (signal !== undefined) release = holdRequest(signal, request);
      const response = await fetchImpl(request);
      if (!response.ok || !(response.headers.get('content-type') ?? '').includes('text/event-stream') || response.body === null) {
        // Release the connection before failing: the body is never read.
        await response.body?.cancel().catch(() => undefined);
        if (!response.ok) throw new Error('SSE request failed with status ' + response.status);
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
    } finally {
      release?.();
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

import { streamSse } from '@tupik/client';
import type { SseEvent } from '@tupik/client';
import { createBackoff } from './backoff.js';
import type { BackoffOptions } from './backoff.js';
import { startReconnecting } from './reconnect.js';
import type { AttemptResult, StreamCallbacks, StreamHandle, StreamTimeouts } from './reconnect.js';
import { safely } from './report.js';

/** The server answered the stream request with something that is not an event stream. */
export class StreamResponseError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'StreamResponseError';
    this.status = status;
  }
}

export interface EventStreamOptions extends StreamCallbacks, StreamTimeouts {
  /**
   * Pass `session.fetch` to send the access token and renew it on a 401. A renewal without an answer is tried again
   * under the backoff; a 401 that comes through is final. Default: the global `fetch`.
   */
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  onEvent: (event: SseEvent) => void;
  /** Initial `Last-Event-ID`, for a stream that continues an earlier one. */
  lastEventId?: string;
  backoff?: BackoffOptions;
  /** Ends the stream, like `close()`. */
  signal?: AbortSignal;
}

/**
 * Statuses a later attempt can fix. Any other error answer ends the stream. From 520 on they are the ones a CDN gives when
 * it does not reach the server; 526, an invalid certificate, is not among them: it waits for a person.
 */
const RETRY_STATUSES: ReadonlySet<number> = new Set([408, 425, 429, 500, 502, 503, 504, 520, 521, 522, 523, 524, 525, 527, 530]);

function retryAfterMs(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - Date.now();
  return Number.isNaN(ms) ? undefined : Math.max(0, ms);
}

/** `undefined` for an event stream; otherwise how the attempt ends. */
function refusal(response: Response): AttemptResult | undefined {
  const { status } = response;
  if (!response.ok) {
    const error = new StreamResponseError(status, `The event stream answered ${status}`);
    if (!RETRY_STATUSES.has(status)) return { error, final: true };
    const afterMs = retryAfterMs(response.headers.get('retry-after'));
    return afterMs === undefined ? { error } : { error, afterMs };
  }
  if (!(response.headers.get('content-type') ?? '').includes('text/event-stream')) {
    return { error: new StreamResponseError(status, 'The answer is not text/event-stream'), final: true };
  }
  // The fetch of React Native itself reads the whole body before it answers and has no `body`.
  if (response.body === null || response.body === undefined) {
    return { error: new StreamResponseError(status, 'This fetch cannot stream a body; pass a streaming one, such as the fetch of expo/fetch'), final: true };
  }
  return undefined;
}

/** The same bytes, with a call to `active` for each chunk: a comment of the server is a sign of life but not an event. */
function watched(body: ReadableStream<Uint8Array>, active: () => void): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) return controller.close();
      active();
      controller.enqueue(value);
    },
    cancel: (reason) => reader.cancel(reason),
  });
}

/**
 * Subscribes to a Server-Sent Events route and keeps the subscription alive: a dropped connection is reopened under an
 * exponential backoff with jitter, with the last event id in `Last-Event-ID`. The `retry:` and `Retry-After` of the
 * server are the least it waits.
 */
export function openEventStream(url: string, options: EventStreamOptions): StreamHandle {
  let lastEventId = options.lastEventId;
  let retryMs: number | undefined;
  const remember = (fields: { id?: string; retry?: number }): void => {
    if (fields.id !== undefined) lastEventId = fields.id;
    if (fields.retry !== undefined) retryMs = fields.retry;
  };

  return startReconnecting(async (signal, opened, active) => {
    const headers = new Headers(options.headers);
    headers.set('accept', 'text/event-stream');
    if (lastEventId !== undefined && lastEventId !== '') headers.set('last-event-id', lastEventId);
    // Read at each attempt: the global fetch is replaced by the runtime after this module loads.
    const response = await (options.fetch ?? globalThis.fetch)(url, { headers, signal });
    // Closed or timed out meanwhile, with a fetch that did not notice.
    if (signal.aborted) {
      await response.body?.cancel().catch(() => undefined);
      return {};
    }
    const refused = refusal(response);
    if (refused !== undefined) {
      await response.body?.cancel().catch(() => undefined);
      return refused;
    }
    opened();
    active(retryMs);
    const body = response.body as ReadableStream<Uint8Array>;
    const note = (fields: { id?: string; retry?: number }): void => {
      remember(fields);
      active(fields.retry);
    };
    let error: unknown;
    try {
      for await (const event of streamSse(options.idleTimeoutMs ? watched(body, active) : body, { onControl: note })) {
        if (signal.aborted) break;
        note(event);
        safely(() => options.onEvent(event));
      }
    } catch (caught) {
      error = caught;
    }
    return { ...(error === undefined ? {} : { error }), ...(retryMs === undefined ? {} : { afterMs: retryMs }) };
  }, createBackoff(options.backoff), options, options.signal);
}

import { streamSse } from '@tupik/client';
import type { SseEvent } from '@tupik/client';
import { createBackoff } from './backoff.js';
import type { BackoffOptions } from './backoff.js';
import { startReconnecting } from './reconnect.js';
import type { AttemptResult, StreamCallbacks, StreamHandle } from './reconnect.js';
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

export interface EventStreamOptions extends StreamCallbacks {
  /** Pass `session.fetch` to send the access token and renew it on a 401. Default: the global `fetch`. */
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  onEvent: (event: SseEvent) => void;
  /** Initial `Last-Event-ID`, for a stream that continues an earlier one. */
  lastEventId?: string;
  backoff?: BackoffOptions;
  /** Ends the stream, like `close()`. */
  signal?: AbortSignal;
}

/** Statuses a later attempt can fix. Any other error answer ends the stream. */
const RETRY_STATUSES: ReadonlySet<number> = new Set([408, 425, 429, 500, 502, 503, 504]);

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

  return startReconnecting(async (signal, opened) => {
    const headers = new Headers(options.headers);
    headers.set('accept', 'text/event-stream');
    if (lastEventId !== undefined && lastEventId !== '') headers.set('last-event-id', lastEventId);
    // Read at each attempt: the global fetch is replaced by the runtime after this module loads.
    const response = await (options.fetch ?? globalThis.fetch)(url, { headers, signal });
    const refused = refusal(response);
    if (refused !== undefined) {
      await response.body?.cancel().catch(() => undefined);
      return refused;
    }
    opened();
    let error: unknown;
    try {
      for await (const event of streamSse(response.body as ReadableStream<Uint8Array>, { onControl: remember })) {
        if (signal.aborted) break;
        remember(event);
        safely(() => options.onEvent(event));
      }
    } catch (caught) {
      error = caught;
    }
    return { ...(error === undefined ? {} : { error }), ...(retryMs === undefined ? {} : { afterMs: retryMs }) };
  }, createBackoff(options.backoff), options, options.signal);
}

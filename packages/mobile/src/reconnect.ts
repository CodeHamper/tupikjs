import { wait } from './abort.js';
import { checked, TIMER_MAX_MS } from './backoff.js';
import type { Backoff } from './backoff.js';
import { reportError, safely } from './report.js';

/**
 * - `connecting`: an attempt is running;
 * - `open`: connected;
 * - `waiting`: disconnected, the next attempt is scheduled;
 * - `paused`: disconnected by `pause()`, waiting for `resume()`;
 * - `closed`: ended by `close()` or by the signal;
 * - `failed`: ended by an answer that a retry cannot fix, or out of attempts.
 */
export type StreamStatus = 'connecting' | 'open' | 'waiting' | 'paused' | 'closed' | 'failed';

/** Controls of a reconnecting stream. No callback runs after `close()` returns. */
export interface StreamHandle {
  readonly status: StreamStatus;
  /** Disconnects and stops the timers until `resume()`. For an app that goes to the background. */
  pause(): void;
  /** Connects again after `pause()`, or skips the wait of the current backoff (the network came back). */
  resume(): void;
  /** Ends the stream for good. */
  close(): void;
}

export interface StreamCallbacks {
  onStatus?: (status: StreamStatus) => void;
  /** A failed attempt. The stream is still alive unless `status` is `failed`. */
  onError?: (error: unknown) => void;
}

export interface StreamTimeouts {
  /**
   * Time an attempt may take to connect, the renewal of the token included. Then it is aborted and the next one is
   * scheduled. Default 60000 ms; 0 turns it off. A server should send the headers, or a first comment, at once.
   */
  connectTimeoutMs?: number;
  /**
   * Silence after which an open connection counts as lost, as after a change of network. Off by default: set it above the
   * interval at which the server sends something. In an SSE stream a comment counts; in a WebSocket only a message does,
   * because the app does not see the pings of the protocol.
   */
  idleTimeoutMs?: number;
}

/** How one connection ended. `final`: do not try again. `afterMs`: the least the server asked to wait. */
export interface AttemptResult {
  readonly error?: unknown;
  readonly final?: boolean;
  readonly afterMs?: number;
}

/**
 * One connection, from start to end. It must end soon after `signal` aborts. It calls `opened` once connected, and `active`
 * at each sign of life, with the least time the server asked to wait before a new connection, if it did.
 */
export type Attempt = (signal: AbortSignal, opened: () => void, active: (afterMs?: number) => void) => Promise<AttemptResult>;

/** Runs one attempt under the time limits. After a timeout or an abort of `current` it does not wait for the attempt to end. */
function runAttempt(attempt: Attempt, current: AbortSignal, connectMs: number, idleMs: number, opened: () => void): Promise<AttemptResult> {
  const own = new AbortController();
  return new Promise((resolve) => {
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let afterMs: number | undefined;
    const finish = (result: AttemptResult): void => {
      over = true;
      clearTimeout(timer);
      current.removeEventListener('abort', stop);
      resolve(result);
    };
    const stop = (): void => {
      finish({});
      own.abort(current.reason);
    };
    const limit = (ms: number, message: string): void => {
      clearTimeout(timer);
      if (over || ms === 0 || ms > TIMER_MAX_MS) return;
      timer = setTimeout(() => {
        const error = new Error(`${message} ${ms} ms`);
        finish({ error, ...(afterMs === undefined ? {} : { afterMs }) });
        own.abort(error);
      }, ms);
    };
    const active = (least?: number): void => {
      afterMs = least ?? afterMs;
      limit(idleMs, 'The connection was silent for');
    };
    current.addEventListener('abort', stop, { once: true });
    limit(connectMs, 'The connection did not open in');
    attempt(own.signal, () => {
      if (over) return;
      active();
      opened();
    }, active).then(finish, (error: unknown) => finish({ error }));
  });
}

/** Runs `attempt` again and again under a backoff. One attempt or one timer is alive at a time, never both. */
export function startReconnecting(
  attempt: Attempt,
  backoff: Backoff,
  callbacks: StreamCallbacks & StreamTimeouts,
  signal: AbortSignal | undefined,
): StreamHandle {
  const connectMs = checked('connectTimeoutMs', callbacks.connectTimeoutMs, 60_000);
  const idleMs = checked('idleTimeoutMs', callbacks.idleTimeoutMs, 0);
  let status: StreamStatus = 'connecting';
  let failures = 0;
  /** Aborts the current attempt or wait. A run whose controller was replaced or aborted is stale and says nothing more. */
  let run = new AbortController();

  const setStatus = (next: StreamStatus): void => {
    if (status === next) return;
    status = next;
    safely(() => callbacks.onStatus?.(next));
  };

  const connect = async (current: AbortSignal): Promise<void> => {
    let stable: ReturnType<typeof setTimeout> | undefined;
    // At once, not when the aborted attempt gets to its end. The controller lives as long as this run.
    current.addEventListener('abort', () => clearTimeout(stable), { once: true });
    while (!current.aborted) {
      setStatus('connecting');
      // The status callback may have paused or closed the stream.
      if (current.aborted) return;
      const opened = (): void => {
        stable = setTimeout(() => { failures = 0; }, backoff.stableAfterMs);
        setStatus('open');
      };
      const result = await runAttempt(attempt, current, connectMs, idleMs, opened);
      clearTimeout(stable);
      if (current.aborted) return;
      const last = result.final === true || failures >= backoff.maxAttempts;
      if (last) end('failed');
      if (result.error !== undefined) safely(() => callbacks.onError?.(result.error));
      if (last || current.aborted) return;
      const delay = backoff.delay(failures, result.afterMs);
      failures += 1;
      setStatus('waiting');
      await wait(delay, current);
    }
  };

  const start = (): void => {
    run.abort();
    run = new AbortController();
    connect(run.signal).catch(reportError);
  };

  const over = (): boolean => status === 'closed' || status === 'failed';
  const end = (final: 'closed' | 'failed'): void => {
    signal?.removeEventListener('abort', close);
    if (final === 'closed') run.abort();
    setStatus(final);
  };
  function close(): void {
    if (!over()) end('closed');
  }

  if (signal?.aborted === true) {
    end('closed');
  } else {
    signal?.addEventListener('abort', close, { once: true });
    start();
  }

  return {
    get status() { return status; },
    pause() {
      if (over() || status === 'paused') return;
      run.abort();
      setStatus('paused');
    },
    resume() {
      if (status === 'paused') failures = 0;
      if (status === 'paused' || status === 'waiting') start();
    },
    close,
  };
}

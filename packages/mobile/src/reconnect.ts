import { wait } from './abort.js';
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

/** How one connection ended. `final`: do not try again. `afterMs`: the least the server asked to wait. */
export interface AttemptResult {
  readonly error?: unknown;
  readonly final?: boolean;
  readonly afterMs?: number;
}

/** One connection, from start to end. It must end soon after `signal` aborts. */
export type Attempt = (signal: AbortSignal, opened: () => void) => Promise<AttemptResult>;

/** Runs `attempt` again and again under a backoff. One attempt or one timer is alive at a time, never both. */
export function startReconnecting(
  attempt: Attempt,
  backoff: Backoff,
  callbacks: StreamCallbacks,
  signal: AbortSignal | undefined,
): StreamHandle {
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
        if (current.aborted) return;
        stable = setTimeout(() => { failures = 0; }, backoff.stableAfterMs);
        setStatus('open');
      };
      const result = await attempt(current, opened)
        .catch((error: unknown): AttemptResult => ({ error }))
        .finally(() => clearTimeout(stable));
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

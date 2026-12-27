/** `setTimeout` fires at once for a delay past 2^31-1 ms. */
export const TIMER_MAX_MS = 2_147_483_647;
/** Floor of a delay: a server that refuses at once must not turn the loop into a busy one. */
const MIN_DELAY_MS = 100;

/** Exponential backoff with jitter, so the phones of a whole region do not reconnect in the same second. */
export interface BackoffOptions {
  /** Ceiling of the first delay; doubles on each attempt. Default 1000 ms. */
  baseDelayMs?: number;
  /** Ceiling of every delay. Default 30000 ms. */
  maxDelayMs?: number;
  /** Retries in a row before the stream gives up. Default unlimited. */
  maxAttempts?: number;
  /** A connection open for this long starts the count over. Default 5000 ms. */
  stableAfterMs?: number;
  /** Source of the jitter, from 0 to 1. Default `Math.random`. */
  random?: () => number;
}

export interface Backoff {
  readonly maxAttempts: number;
  readonly stableAfterMs: number;
  /** Delay before attempt number `attempt` (0 is the first retry); never shorter than `atLeastMs`, a hint of the server. */
  delay(attempt: number, atLeastMs?: number): number;
}

export function checked(name: string, value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) throw new RangeError(`${name} must be a number >= 0 (got ${String(value)})`);
  return value;
}

export function createBackoff(options: BackoffOptions = {}): Backoff {
  const base = checked('baseDelayMs', options.baseDelayMs, 1000);
  const max = checked('maxDelayMs', options.maxDelayMs, 30_000);
  const random = options.random ?? Math.random;
  return {
    maxAttempts: checked('maxAttempts', options.maxAttempts, Infinity),
    stableAfterMs: Math.min(checked('stableAfterMs', options.stableAfterMs, 5000), TIMER_MAX_MS),
    delay(attempt, atLeastMs = 0) {
      // Finite at every step: `0 * Infinity` is NaN, and a timer with NaN fires at once.
      const ceiling = Math.min(base * 2 ** Math.min(attempt, 30), max, TIMER_MAX_MS);
      // Half fixed, half random: spread out, and still growing from one attempt to the next.
      const jittered = ceiling / 2 + (ceiling / 2) * random();
      return Math.min(Math.max(jittered, atLeastMs, MIN_DELAY_MS), TIMER_MAX_MS);
    },
  };
}

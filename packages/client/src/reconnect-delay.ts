/** Floor for reconnect delays: a zero or tiny delay with an instantly failing server would busy-loop. */
export const RECONNECT_MIN_DELAY_MS = 100;
/**
 * A connection must stay open this long before its reconnect attempts count as over. A server that accepts and
 * closes at once keeps the delay growing; a connection that stays up resets it.
 */
export const STABLE_CONNECTION_MS = 5_000;
/** Ceiling: `setTimeout` fires immediately for delays past 2^31-1 ms. */
export const RECONNECT_MAX_DELAY_MS = 2_147_483_647;

/** Throws `RangeError` unless `value` (when set) is a number >= 0. `Infinity` is allowed and clamped by {@link clampDelay}. */
export function assertReconnectNumber(name: string, value: number | undefined): void {
  if (value === undefined) return;
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
    throw new RangeError(`reconnect ${name} must be a number >= 0 (got ${String(value)})`);
  }
}

/** Keeps a delay inside [{@link RECONNECT_MIN_DELAY_MS}, {@link RECONNECT_MAX_DELAY_MS}]. */
export function clampDelay(ms: number): number {
  return Math.min(Math.max(ms, RECONNECT_MIN_DELAY_MS), RECONNECT_MAX_DELAY_MS);
}

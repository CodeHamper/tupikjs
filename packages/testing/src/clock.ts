/** A clock that only moves when the test moves it. */
export interface TestClock {
  /** Current time in epoch ms. Bound: pass it as the `now` option of a store or a middleware. */
  readonly now: () => number;
  /** Moves the clock forward by `ms` and returns the new time. */
  readonly advance: (ms: number) => number;
  /** Sets the time, backwards too (a clock correction). */
  readonly set: (time: number) => void;
}

/** A fixed start, so a test never depends on the wall clock: 2023-11-14T22:13:20Z. */
export const CLOCK_START = 1_700_000_000_000;

function checkTime(label: string, value: number, min: number): number {
  if (!Number.isFinite(value) || value < min) throw new RangeError(`createTestClock: ${label} must be a finite number >= ${min}, received ${value}`);
  return value;
}

/**
 * Time under the control of the test, for whatever takes a `now` option: rate limit windows, TTLs, sessions and
 * token expiry are checked without waiting. It does not replace `Date` or timers.
 */
export function createTestClock(start: number = CLOCK_START): TestClock {
  let time = checkTime('start', start, 0);
  return {
    now: () => time,
    advance: (ms) => (time += checkTime('advance', ms, 0)),
    set: (value) => {
      time = checkTime('set', value, 0);
    },
  };
}

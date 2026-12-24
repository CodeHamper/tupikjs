/**
 * Byte limit from an option: `fallback` when unset, else a number `>= 0`
 * (`Infinity` turns the limit off on purpose). Anything else (`NaN` from
 * `Number(process.env.X)`, a negative number, a string) throws a `RangeError`
 * instead of silently disabling the limit, since every `size > NaN` is false.
 */
export function byteLimit(name: string, value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
    throw new RangeError(name + ' must be a number >= 0 (Infinity disables it)');
  }
  return value;
}

/**
 * A `node:http` limit where `0` means "off": an integer `>= 0`, or `undefined` to keep Node's default. Node checks these
 * values late (on a connection) or never, so a bad one fails here, at startup.
 */
export function countLimit(name: string, value: number | undefined): number | undefined {
  if (value !== undefined && (!Number.isSafeInteger(value) || value < 0)) {
    throw new RangeError(name + ' must be an integer >= 0 (0 disables it), received ' + String(value));
  }
  return value;
}

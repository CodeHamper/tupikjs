/**
 * Creation-time check of a numeric option: a finite number of at least `min`
 * (0 by default). `NaN` and `Infinity` would silently disable the check they
 * configure (a `NaN` threshold compresses everything, an `Infinity` window
 * answers `Retry-After: Infinity`), so they throw instead.
 */
export function checkNumber(label: string, name: string, value: number, min = 0): number {
  if (!Number.isFinite(value) || value < min) {
    throw new RangeError(`${label}: ${name} must be a finite number ${min > 0 ? 'greater than 0' : `${min} or more`}`);
  }
  return value;
}

/** `checkNumber` for an optional option: `fallback` when it is `undefined`. */
export function optionalNumber(label: string, name: string, value: number | undefined, fallback: number, min = 0): number {
  return value === undefined ? fallback : checkNumber(label, name, value, min);
}

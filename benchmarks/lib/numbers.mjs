// Numbers shared by the benchmarks: reading them from the environment and from budgets.json, and summarizing samples.
// A gate that compares against NaN always answers "not over the limit", so nothing here lets a NaN through.
//
// Plain ESM with no dependencies: it runs under node, under tsx and under bun, from any working directory.
import { readFileSync } from 'node:fs';

const BUDGETS_URL = new URL('../budgets.json', import.meta.url);

/** `value` when it is a finite number above zero, `undefined` otherwise. Blank text reads as zero, so it is refused too. */
export function positive(value) {
  const number = typeof value === 'string' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) && number > 0 ? number : undefined;
}

/**
 * A setting from the environment. Unset or empty takes the fallback; anything that is not a positive number is an
 * error, because a benchmark of `NaN` rounds or a limit of `NaN` would look like a result.
 * @param {Record<string, string | undefined>} env
 * @param {string} name
 * @param {number} fallback
 * @param {{ integer?: boolean }} [options]
 */
export function envNumber(env, name, fallback, { integer = false } = {}) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = positive(raw);
  if (value === undefined || (integer && !Number.isInteger(value))) {
    throw new Error(`${name}=${JSON.stringify(raw)} is not a positive ${integer ? 'integer' : 'number'}`);
  }
  return value;
}

/**
 * The parsed budgets.json. A missing or malformed file is an error: falling back to other limits would weaken a gate
 * without a word.
 * @param {string | URL} [path]
 */
export function readBudgets(path = BUDGETS_URL) {
  let budgets;
  try {
    budgets = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`cannot read the budgets of ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (typeof budgets !== 'object' || budgets === null || Array.isArray(budgets)) throw new Error(`${path} is not an object of budgets`);
  return budgets;
}

/** Middle value, or the mean of the two in the middle. The input is not changed. */
export function median(values) {
  if (values.length === 0) throw new Error('median of no values');
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The sample at quantile `q` (0 to 1), rounding the position down: always a value that was measured. */
export function quantile(values, q) {
  if (values.length === 0) throw new Error('quantile of no values');
  if (!(q >= 0 && q <= 1)) throw new Error(`quantile ${q} is not between 0 and 1`);
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * q)];
}

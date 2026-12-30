// Pure helpers of the startup gate (startup.ci.mjs): the limits, the probe output, the verdict and the log lines.
// Nothing here measures time, so the tests of this module do not depend on the machine.
//
// Plain ESM with no dependencies: it runs under node, under tsx and under bun, from any working directory.
import { existsSync } from 'node:fs';
import { envNumber, positive } from './numbers.mjs';

/** The measurements of one probe, in the order they are reported. `key` is the field of the probe JSON. */
export const METRICS = /** @type {const} */ ([
  { key: 'importMs', label: 'import', budget: 'coreImportMaxMs', env: 'TUPIK_STARTUP_IMPORT_MAX_MS' },
  { key: 'coldStartMs', label: 'cold start', budget: 'coreColdStartMaxMs', env: 'TUPIK_STARTUP_MAX_MS' },
]);

/**
 * The limits of the gate in ms: the environment when set, else `startup` of budgets.json. An invalid value in either
 * place is an error, never a silent fallback.
 * @param {Record<string, string | undefined>} env
 * @param {Record<string, unknown>} budgets parsed budgets.json
 * @returns {{ importMs: number, coldStartMs: number }}
 */
export function startupLimits(env, budgets) {
  const section = budgets['startup'];
  /** @type {Record<string, number>} */
  const limits = {};
  for (const metric of METRICS) {
    const override = env[metric.env];
    if (override !== undefined && override !== '') {
      // Throws on anything that is not a positive number; the fallback is never used here.
      limits[metric.key] = envNumber(env, metric.env, 0);
      continue;
    }
    const raw = typeof section === 'object' && section !== null ? /** @type {Record<string, unknown>} */ (section)[metric.budget] : undefined;
    const fromBudget = positive(raw);
    if (fromBudget === undefined) throw new Error(`startup.${metric.budget} of budgets.json is not a positive number: ${JSON.stringify(raw)}`);
    limits[metric.key] = fromBudget;
  }
  return { importMs: /** @type {number} */ (limits['importMs']), coldStartMs: /** @type {number} */ (limits['coldStartMs']) };
}

/**
 * The measurements printed by the probe: the last line of its stdout, as JSON with a positive `importMs` and a
 * `coldStartMs` not below it. Anything else is an error, so a broken probe can never read as fast.
 * @param {string} stdout
 * @returns {{ importMs: number, coldStartMs: number }}
 */
export function parseProbe(stdout) {
  const line = stdout.trim().split('\n').at(-1) ?? '';
  let data;
  try {
    data = JSON.parse(line);
  } catch {
    throw new Error(`probe printed no JSON: ${JSON.stringify(line.slice(0, 200))}`);
  }
  const importMs = positive(data?.importMs);
  const coldStartMs = positive(data?.coldStartMs);
  if (importMs === undefined || coldStartMs === undefined || coldStartMs < importMs) {
    throw new Error(`probe printed invalid timings: ${line.slice(0, 200)}`);
  }
  return { importMs, coldStartMs };
}

/**
 * Best (minimum) of the samples against the limit. Noise on a shared runner only adds time; a real regression raises
 * the minimum too.
 * @param {readonly number[]} samples
 * @param {number} limit
 * @returns {{ best: number, pass: boolean }}
 */
export function evaluate(samples, limit) {
  if (samples.length === 0) throw new Error('no samples to evaluate');
  for (const sample of samples) if (positive(sample) === undefined) throw new Error(`invalid sample: ${sample}`);
  const best = Math.min(...samples);
  return { best, pass: best <= limit };
}

/** `12.34` for a number of ms. */
export const ms = (value) => value.toFixed(2);

/**
 * One result line: `  import      best=7.10ms  limit=40ms  samples=[...] -> PASS`.
 * @param {string} label
 * @param {readonly number[]} samples
 * @param {number} limit
 */
export function formatResult(label, samples, limit) {
  const { best, pass } = evaluate(samples, limit);
  return `  ${label.padEnd(10)}  best=${ms(best)}ms  limit=${limit}ms  samples=[${samples.map(ms).join(', ')}] -> ${pass ? 'PASS' : 'FAIL'}`;
}

/**
 * Why the gate cannot run against `entry` (the built `@tupik/core`), or `undefined` when it exists.
 * @param {string | URL} entry
 */
export function missingBuild(entry) {
  return existsSync(entry)
    ? undefined
    : `${entry instanceof URL ? entry.pathname : entry} is missing: build @tupik/core first (pnpm --filter @tupik/core build)`;
}

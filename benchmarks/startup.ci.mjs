/**
 * CI gate for the startup of `@tupik/core`: cold `await import('@tupik/core')`, and a minimal cold start (the import,
 * `createApp` with one GET route and the first `app.fetch`).
 *
 * Each sample is a fresh Node process running lib/startup-probe.mjs, so nothing is cached in the module graph. The
 * best (minimum) of SAMPLES is kept, as in router.ci.ts: noise on a shared runner only adds time, while a real
 * regression raises the minimum too. The gate fails with exit code 1 when a best-of-SAMPLES exceeds its limit on
 * ATTEMPTS consecutive passes, or when the probe keeps failing; with exit code 2 when a limit is invalid or the core is
 * not built. Limits: startup.coreImportMaxMs and startup.coreColdStartMaxMs of budgets.json, overridden by
 * `TUPIK_STARTUP_IMPORT_MAX_MS` and `TUPIK_STARTUP_MAX_MS`.
 *
 * Usage: `pnpm bench:startup` (requires `@tupik/core` to be built).
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readBudgets } from './lib/numbers.mjs';
import { METRICS, evaluate, formatResult, missingBuild, parseProbe, startupLimits } from './lib/startup.mjs';
import { benchmarkEnvironment, formatTupikLine } from './versions.mjs';

const SAMPLES = 7;
const ATTEMPTS = 2;
/** A failed spawn (timeout, crash, bad output) is retried this many times before the gate gives up. */
const PROBE_TRIES = 3;
const PROBE_TIMEOUT_MS = 30_000;
const PROBE = fileURLToPath(new URL('./lib/startup-probe.mjs', import.meta.url));
const CORE_ENTRY = new URL('../packages/core/dist/index.mjs', import.meta.url);

let limits;
try {
  limits = startupLimits(process.env, readBudgets());
} catch (error) {
  console.error(`invalid limit: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(2);
}
const missing = missingBuild(CORE_ENTRY);
if (missing !== undefined) {
  console.error(missing);
  process.exit(2);
}

/** One probe in a fresh process. Explicit env: no NODE_OPTIONS (a loader would be measured too), no network. */
function probe() {
  let lastError = '';
  for (let tryNumber = 1; tryNumber <= PROBE_TRIES; tryNumber++) {
    const result = spawnSync(process.execPath, [PROBE], {
      cwd: fileURLToPath(new URL('.', import.meta.url)),
      env: { PATH: process.env['PATH'] ?? '' },
      encoding: 'utf8',
      timeout: PROBE_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    try {
      if (result.error !== undefined) throw result.error;
      if (result.status !== 0) throw new Error(`exit ${result.status ?? result.signal}: ${result.stderr.trim().slice(0, 500)}`);
      return parseProbe(result.stdout);
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      console.error(`  probe try ${tryNumber}/${PROBE_TRIES} failed: ${lastError}`);
    }
  }
  throw new Error(`probe failed ${PROBE_TRIES} times: ${lastError}`);
}

const environment = benchmarkEnvironment(['@tupik/core']);
console.log(formatTupikLine(environment));
console.log(
  `startup CI gate: @tupik/core=${environment.tupik['@tupik/core']} commit=${environment.commit} node=${environment.node} platform=${environment.platform} ` +
    `${SAMPLES} fresh processes per attempt, limits import=${limits.importMs}ms cold start=${limits.coldStartMs}ms (best of ${SAMPLES})`,
);

/** One pass: SAMPLES probes; true when every metric's best is within its limit. */
function gatePass(attempt) {
  console.log(`attempt ${attempt}/${ATTEMPTS}`);
  const samples = Object.fromEntries(METRICS.map((metric) => [metric.key, /** @type {number[]} */ ([])]));
  for (let s = 0; s < SAMPLES; s++) {
    const timings = probe();
    for (const metric of METRICS) samples[metric.key].push(timings[metric.key]);
  }
  let pass = true;
  for (const metric of METRICS) {
    console.log(formatResult(metric.label, samples[metric.key], limits[metric.key]));
    pass &&= evaluate(samples[metric.key], limits[metric.key]).pass;
  }
  return pass;
}

// A transient burst of runner contention can push one pass over a limit; a real regression exceeds it on every pass.
let pass = false;
try {
  for (let attempt = 1; attempt <= ATTEMPTS && !pass; attempt++) pass = gatePass(attempt);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
console.log(`startup of @tupik/core -> ${pass ? 'PASS' : 'FAIL'} (limits import=${limits.importMs}ms cold start=${limits.coldStartMs}ms)`);
process.exit(pass ? 0 : 1);

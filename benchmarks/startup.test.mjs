// Tests of the startup gate of @tupik/core. Run: node --test benchmarks/startup.test.mjs
// The helpers are tested with fixed numbers; the script is spawned only with limits that decide the verdict whatever
// the machine (an invalid one, or one far below any real start), so no test depends on how fast this machine is.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readBudgets } from './lib/numbers.mjs';
import { METRICS, evaluate, formatResult, missingBuild, parseProbe, startupLimits } from './lib/startup.mjs';

const SCRIPT = fileURLToPath(new URL('./startup.ci.mjs', import.meta.url));
const CORE_ENTRY = new URL('../packages/core/dist/index.mjs', import.meta.url);
const BUDGETS = { startup: { coreImportMaxMs: 40, coreColdStartMaxMs: 80 } };

function gate(env) {
  return spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8', timeout: 120_000, env: { PATH: process.env['PATH'] ?? '', ...env } });
}

test('the committed budgets have a valid startup section, cold start not below import', () => {
  const limits = startupLimits({}, readBudgets());
  assert.ok(limits.importMs > 0 && limits.coldStartMs >= limits.importMs, JSON.stringify(limits));
});

test('the CI env and the performance docs state the limits of budgets.json', () => {
  const limits = startupLimits({}, readBudgets());
  const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.match(ci, new RegExp(`^ {6}TUPIK_STARTUP_IMPORT_MAX_MS: ${limits.importMs}$`, 'm'));
  assert.match(ci, new RegExp(`^ {6}TUPIK_STARTUP_MAX_MS: ${limits.coldStartMs}$`, 'm'));
  assert.match(ci, /^ {8}run: pnpm bench:startup$/m);
  const docs = readFileSync(new URL('../apps/docs/src/data/content/performance.ts', import.meta.url), 'utf8');
  assert.ok(docs.includes(`gated at ${limits.importMs} ms and ${limits.coldStartMs} ms`), 'English limits of the docs');
  assert.ok(docs.includes(`limites de ${limits.importMs} ms e ${limits.coldStartMs} ms`), 'Portuguese limits of the docs');
});

test('startupLimits reads budgets.json and lets each env variable override its own limit', () => {
  assert.deepEqual(startupLimits({}, BUDGETS), { importMs: 40, coldStartMs: 80 });
  assert.deepEqual(startupLimits({ TUPIK_STARTUP_IMPORT_MAX_MS: '', TUPIK_STARTUP_MAX_MS: '' }, BUDGETS), { importMs: 40, coldStartMs: 80 });
  assert.deepEqual(startupLimits({ TUPIK_STARTUP_MAX_MS: '120' }, BUDGETS), { importMs: 40, coldStartMs: 120 });
  assert.deepEqual(startupLimits({ TUPIK_STARTUP_IMPORT_MAX_MS: '2.5' }, BUDGETS), { importMs: 2.5, coldStartMs: 80 });
  // An override covers a missing budget, but only for its own limit.
  assert.deepEqual(startupLimits({ TUPIK_STARTUP_IMPORT_MAX_MS: '1', TUPIK_STARTUP_MAX_MS: '2' }, {}), { importMs: 1, coldStartMs: 2 });
});

test('startupLimits refuses an invalid env value or budget instead of falling back', () => {
  for (const value of [' ', '0', '-5', 'abc', '40ms', 'NaN', 'Infinity']) {
    assert.throws(() => startupLimits({ TUPIK_STARTUP_MAX_MS: value }, BUDGETS), /TUPIK_STARTUP_MAX_MS=.* is not a positive number/, value);
    assert.throws(() => startupLimits({ TUPIK_STARTUP_IMPORT_MAX_MS: value }, BUDGETS), /TUPIK_STARTUP_IMPORT_MAX_MS=/, value);
  }
  for (const budgets of [{}, { startup: null }, { startup: [] }, { startup: { coreImportMaxMs: 40 } }, { startup: { coreImportMaxMs: '40', coreColdStartMaxMs: 0 } }, { startup: { coreImportMaxMs: -1, coreColdStartMaxMs: 80 } }]) {
    assert.throws(() => startupLimits({}, budgets), /startup\.core(Import|ColdStart)MaxMs of budgets\.json is not a positive number/, JSON.stringify(budgets));
  }
});

test('parseProbe takes the last JSON line and refuses anything that could pass for fast', () => {
  assert.deepEqual(parseProbe('{"importMs":4.2,"coldStartMs":8.4}\n'), { importMs: 4.2, coldStartMs: 8.4 });
  assert.deepEqual(parseProbe('warning: noise\n{"importMs":1,"coldStartMs":1}'), { importMs: 1, coldStartMs: 1 });
  for (const stdout of ['', 'ok', '{', 'null', '{}', '{"importMs":4}', '{"importMs":0,"coldStartMs":1}', '{"importMs":-1,"coldStartMs":1}', '{"importMs":"4","coldStartMs":"8"}x', '{"importMs":5,"coldStartMs":4}']) {
    assert.throws(() => parseProbe(stdout), /probe printed/, JSON.stringify(stdout));
  }
});

test('evaluate keeps the best sample and passes at the limit, not above it', () => {
  assert.deepEqual(evaluate([9, 4, 30], 5), { best: 4, pass: true });
  assert.deepEqual(evaluate([5], 5), { best: 5, pass: true });
  assert.deepEqual(evaluate([5.01, 7], 5), { best: 5.01, pass: false });
  assert.throws(() => evaluate([], 5), /no samples/);
  for (const bad of [Number.NaN, 0, -1, Infinity]) assert.throws(() => evaluate([3, bad], 5), /invalid sample/, String(bad));
});

test('formatResult prints the best, the limit, every sample and the verdict', () => {
  assert.equal(formatResult('import', [5.333, 3.7], 40), '  import      best=3.70ms  limit=40ms  samples=[5.33, 3.70] -> PASS');
  assert.equal(formatResult('cold start', [90, 85], 80), '  cold start  best=85.00ms  limit=80ms  samples=[90.00, 85.00] -> FAIL');
  assert.deepEqual(METRICS.map((metric) => metric.env), ['TUPIK_STARTUP_IMPORT_MAX_MS', 'TUPIK_STARTUP_MAX_MS']);
});

test('missingBuild names the missing file and how to build it', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'tupik-startup-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.equal(missingBuild(dir), undefined);
  assert.match(missingBuild(join(dir, 'index.mjs')) ?? '', /index\.mjs is missing: build @tupik\/core first/);
});

test('the gate exits 2 on an invalid limit, before measuring anything', () => {
  for (const env of [{ TUPIK_STARTUP_MAX_MS: 'abc' }, { TUPIK_STARTUP_IMPORT_MAX_MS: '0' }]) {
    const result = gate(env);
    assert.equal(result.status, 2, result.stdout + result.stderr);
    assert.match(result.stderr, /invalid limit: TUPIK_STARTUP_/);
    assert.equal(result.stdout, '');
  }
});

const unbuilt = existsSync(CORE_ENTRY) ? false : 'build @tupik/core first';

test('the gate refuses a planted regression: a limit no real start can meet exits 1', { skip: unbuilt }, () => {
  const result = gate({ TUPIK_STARTUP_MAX_MS: '0.001' });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /^Tupik @tupik\/core \S+ · commit \S+ · Node v/m);
  assert.match(result.stdout, /attempt 2\/2/, 'a failing pass is measured again before the gate fails');
  assert.match(result.stdout, /cold start {2}best=\d+\.\d{2}ms {2}limit=0\.001ms .* -> FAIL/);
  assert.match(result.stdout, /startup of @tupik\/core -> FAIL/);
});

test('the gate passes with generous limits and reports both measurements', { skip: unbuilt }, () => {
  const result = gate({ TUPIK_STARTUP_IMPORT_MAX_MS: '60000', TUPIK_STARTUP_MAX_MS: '60000' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /import {6}best=\d+\.\d{2}ms {2}limit=60000ms .* -> PASS/);
  assert.match(result.stdout, /startup of @tupik\/core -> PASS/);
});

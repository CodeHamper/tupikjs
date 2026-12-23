// Pure-function tests for the Phase P parity gate. Run: node --test benchmarks/parity.test.mjs
// Importing parity.mjs must not start any server (guarded by import.meta.url).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { computeRatios, formatParityTable, resolveBudget } from './parity.mjs';

const budget = { nodeVsRawMin: 0.55, nodeVsHonoMin: 0.75 };

test('computeRatios divides tupik by raw and by hono', () => {
  const r = computeRatios({ tupik: { reqPerSec: 6000 }, raw: { reqPerSec: 10000 }, hono: { reqPerSec: 8000 } }, budget);
  assert.equal(r.ratios.nodeVsRaw, 0.6);
  assert.equal(r.ratios.nodeVsHono, 0.75);
  assert.equal(r.pass, true);
});

test('computeRatios fails when tupik/raw is below budget', () => {
  const r = computeRatios({ tupik: 5000, raw: 10000, hono: 5000 }, budget);
  assert.equal(r.ratios.nodeVsRaw, 0.5);
  assert.equal(r.pass, false);
  assert.equal(r.checks.find((c) => c.name === 'nodeVsRaw').pass, false);
});

test('computeRatios fails when tupik/hono is below budget even if raw passes', () => {
  const r = computeRatios({ tupik: 7000, raw: 10000, hono: 10000 }, budget);
  assert.equal(r.checks.find((c) => c.name === 'nodeVsRaw').pass, true);
  assert.equal(r.checks.find((c) => c.name === 'nodeVsHono').pass, false);
  assert.equal(r.pass, false);
});

test('missing hono is excluded from the pass calculation', () => {
  for (const hono of [undefined, null]) {
    const r = computeRatios({ tupik: 6000, raw: 10000, hono }, budget);
    assert.equal(r.ratios.nodeVsHono, null);
    const check = r.checks.find((c) => c.name === 'nodeVsHono');
    assert.equal(check.required, false);
    assert.equal(check.pass, null);
    assert.equal(r.pass, true);
  }
});

test('missing or zero raw baseline fails (required ratio cannot be computed)', () => {
  assert.equal(computeRatios({ tupik: 6000, raw: 0 }, budget).pass, false);
  assert.equal(computeRatios({ tupik: 6000 }, budget).pass, false);
  assert.equal(computeRatios({ tupik: 6000 }, budget).ratios.nodeVsRaw, null);
});

test('ratio exactly at the budget passes', () => {
  assert.equal(computeRatios({ tupik: 55, raw: 100 }, budget).pass, true);
});

test('resolveBudget: budgets.json values, env overrides win', () => {
  const json = { parity: { nodeVsRawMin: 0.6, nodeVsHonoMin: 0.8, bunVsRawMin: 0.7 } };
  assert.deepEqual(resolveBudget(json, {}), { nodeVsRawMin: 0.6, nodeVsHonoMin: 0.8, bunVsRawMin: 0.7 });
  assert.deepEqual(resolveBudget(json, { TUPIK_PARITY_MIN: '0.4', TUPIK_PARITY_HONO_MIN: '0.5' }), {
    nodeVsRawMin: 0.4,
    nodeVsHonoMin: 0.5,
    bunVsRawMin: 0.4,
  });
  assert.deepEqual(resolveBudget({}, { TUPIK_PARITY_MIN: '' }), { nodeVsRawMin: 0.55, nodeVsHonoMin: 0.75, bunVsRawMin: 0.55 });
  assert.equal(resolveBudget(json, { TUPIK_PARITY_MIN: 'abc' }).nodeVsRawMin, 0.6);
});

test('formatParityTable aligns columns and renders missing values as —', () => {
  const out = formatParityTable([
    { name: 'raw', reqPerSec: 12345.6, p99: 12, ratio: 1 },
    { name: 'tupik', reqPerSec: 7000, p99: 20, ratio: 0.567 },
    { name: 'hono', reqPerSec: null, p99: null, ratio: null },
  ]);
  const lines = out.split('\n');
  assert.equal(lines.length, 5);
  assert.match(lines[0], /^name\s+\|\s+req\/s \| p99 \(ms\) \| ratio vs raw$/);
  assert.match(lines[1], /^-+-\|-+-\|-+-\|-+$/);
  assert.match(lines[2], /^raw\s+\|\s+12,346 \|\s+12 \|\s+1\.000$/);
  assert.match(lines[3], /0\.567$/);
  assert.match(lines[4], /^hono\s+\|\s+— \|\s+— \|\s+—$/);
  assert.equal(new Set(lines.map((l) => l.length)).size, 1);
});

test('an override that is blank, zero or negative does not turn the gate off', () => {
  const json = { parity: { nodeVsRawMin: 0.8, nodeVsHonoMin: 0.9, bunVsRawMin: 0.75 } };
  for (const value of [' ', '\t', '0', '-1', 'NaN', 'Infinity']) {
    assert.deepEqual(resolveBudget(json, { TUPIK_PARITY_MIN: value, TUPIK_PARITY_HONO_MIN: value }), json.parity, JSON.stringify(value));
  }
});

test('a ratio in budgets.json that is not a positive number is refused', () => {
  for (const value of [null, '0.8', 0, -0.5, Number.NaN]) {
    assert.throws(() => resolveBudget({ parity: { nodeVsRawMin: value } }, {}), /nodeVsRawMin/, String(value));
  }
});

test('a server that failed requests fails the gate, however fast it answered', () => {
  const fast = { reqPerSec: 9000, errors: 0, non2xx: 0 };
  assert.equal(computeRatios({ tupik: fast, raw: { ...fast, reqPerSec: 10000 } }, budget).pass, true);
  for (const broken of [{ errors: 1 }, { non2xx: 5 }]) {
    assert.equal(computeRatios({ tupik: { ...fast, ...broken }, raw: fast }, budget).pass, false, JSON.stringify(broken));
    assert.equal(computeRatios({ tupik: fast, raw: { ...fast, ...broken } }, budget).pass, false, JSON.stringify(broken));
    assert.equal(computeRatios({ tupik: fast, raw: fast, hono: { ...fast, ...broken } }, budget).pass, false, JSON.stringify(broken));
  }
});

test('a measurement that is not a number, or is negative, never passes', () => {
  for (const value of [Number.NaN, Number.POSITIVE_INFINITY, -6000, '6000']) {
    assert.equal(computeRatios({ tupik: value, raw: 10000 }, budget).pass, false, String(value));
    assert.equal(computeRatios({ tupik: 6000, raw: value }, budget).pass, false, String(value));
  }
  // Two negative numbers divide into a positive ratio.
  assert.equal(computeRatios({ tupik: -9000, raw: -10000 }, budget).pass, false);
});

test('the ratio does not depend on the unit or the speed of the machine', () => {
  for (const scale of [1e-3, 0.5, 1, 7, 1e6]) {
    const r = computeRatios({ tupik: 6000 * scale, raw: 10000 * scale }, budget);
    assert.ok(Math.abs(r.ratios.nodeVsRaw - 0.6) < 1e-12, String(scale));
    assert.equal(r.pass, true);
  }
});

test('the committed budgets are complete and at least as strict as the fallback', () => {
  const committed = JSON.parse(readFileSync(new URL('./budgets.json', import.meta.url), 'utf8'));
  const resolved = resolveBudget(committed, {});
  assert.deepEqual(resolved, committed.parity);
  for (const [name, min] of Object.entries(resolveBudget({}, {}))) assert.ok(resolved[name] >= min, name);
  assert.ok(committed.router.matchP99MaxNs > 0 && committed.core.maxGzipBytes > 0 && committed.schemaBuilders.maxGzipBytes > 0);
});

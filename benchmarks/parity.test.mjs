// Pure-function tests for the Phase P parity gate. Run: node --test benchmarks/parity.test.mjs
// Importing parity.mjs must not start any server (guarded by import.meta.url).
import assert from 'node:assert/strict';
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

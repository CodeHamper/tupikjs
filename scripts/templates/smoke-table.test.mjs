// Unit tests of the parity table generator: the table follows the smoke results and nothing else.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { CASES } from './smoke.mjs';
import { OUTPUT, SNAPSHOT, checkResults, parityData, renderModule } from './smoke-table.mjs';

const all = (runtime, ok = true) => CASES.map((item) => ({ runtime, case: item.id, ok }));

describe('smoke parity table', () => {
  it('marks each case ok, failed or untested from the results', () => {
    const results = [...all('bun'), ...all('workers').map((r) => (r.case === 'not-found' ? { ...r, ok: false } : r))];
    const data = parityData({ recordedOn: '2026-12-15', versions: { bun: 'Bun 1.4.5' }, results });
    const row = (id) => data.runtimes.find((runtime) => runtime.id === id);
    assert.deepEqual(row('bun').results, CASES.map(() => 'ok'));
    assert.equal(row('bun').version, 'Bun 1.4.5');
    assert.equal(row('workers').results[CASES.findIndex((item) => item.id === 'not-found')], 'failed');
    assert.deepEqual(row('node').results, CASES.map(() => 'untested'));
    assert.deepEqual(row('deno').results, CASES.map(() => 'untested'));
    assert.equal(row('deno').version, null);
    assert.deepEqual(data.cases.map((item) => item.id), CASES.map((item) => item.id));
  });

  it('refuses unknown runtimes and cases, duplicates and a missing ok', () => {
    assert.throws(() => checkResults([{ runtime: 'lambda', case: 'root', ok: true }]), /unknown runtime/);
    assert.throws(() => checkResults([{ runtime: 'bun', case: 'nope', ok: true }]), /unknown case/);
    assert.throws(() => checkResults([...all('bun'), { runtime: 'bun', case: 'root', ok: true }]), /appears twice/);
    assert.throws(() => checkResults([{ runtime: 'bun', case: 'root' }]), /no boolean ok/);
  });

  it('the committed site data matches the committed snapshot', () => {
    assert.equal(readFileSync(OUTPUT, 'utf8'), renderModule(JSON.parse(readFileSync(SNAPSHOT, 'utf8'))));
  });
});

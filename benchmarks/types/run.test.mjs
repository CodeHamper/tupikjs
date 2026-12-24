// Unit test for the Phase O fixture generator. Run: node --test benchmarks/types/run.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { applyTypeVariant, generateFixture, TYPE_VARIANTS } from './load-fixture.mjs';

test('generateFixture(3) emits exactly 3 route registrations with 3 distinct paths', () => {
  const source = generateFixture(3);
  const registrations = source.match(/\.register\(createModule\(\)\.(get|post)\(/g) ?? [];
  assert.equal(registrations.length, 3);
  const paths = [...source.matchAll(/\.(?:get|post)\('([^']+)', \{ access: 'public', handler/g)].map((m) => m[1]);
  assert.deepEqual(paths, ['/r/0', '/r/1', '/r/2/:id']);
  assert.equal(new Set(paths).size, 3);
  assert.match(source, /from '@tupik\/core'/);
  assert.match(source, /from '@tupik\/client'/);
  assert.match(source, /createTypedClient<typeof app>/);
  assert.match(source, /result\.data/);
});

test('generateFixture is deterministic', () => {
  assert.equal(generateFixture(3), generateFixture(3));
  assert.equal(generateFixture(200), generateFixture(200));
});

test('generated source has zero syntactic diagnostics', () => {
  for (const size of [1, 3, 50]) {
    const sourceFile = ts.createSourceFile(`fixture-${size}.ts`, generateFixture(size), ts.ScriptTarget.ES2022, true);
    // `parseDiagnostics` is internal; fall back to the program-level syntactic check.
    const diagnostics =
      /** @type {{ parseDiagnostics?: readonly unknown[] }} */ (sourceFile).parseDiagnostics ??
      ts.createProgram({ rootNames: [], options: {} }).getSyntacticDiagnostics(sourceFile);
    assert.equal(diagnostics.length, 0, `syntactic diagnostics for ${size} routes`);
  }
});

test('generateFixture rejects non-positive sizes', () => {
  assert.throws(() => generateFixture(0), RangeError);
});

test("shape 'single-module' emits one register with N chained verbs", () => {
  const source = generateFixture(3, { shape: 'single-module' });
  assert.equal((source.match(/\.register\(/g) ?? []).length, 1);
  assert.equal((source.match(/createModule\(\)/g) ?? []).length, 1);
  const paths = [...source.matchAll(/\.(?:get|post)\('([^']+)', \{ access: 'public', handler/g)].map((m) => m[1]);
  assert.deepEqual(paths, ['/r/0', '/r/1', '/r/2/:id']);
});

test("shape 'variadic' emits one register with N single-verb modules", () => {
  const source = generateFixture(3, { shape: 'variadic' });
  assert.equal((source.match(/\.register\(/g) ?? []).length, 1);
  assert.equal((source.match(/createModule\(\)\.(get|post)\(/g) ?? []).length, 3);
});

test("default shape equals explicit 'modules' and unknown shapes are rejected", () => {
  assert.equal(generateFixture(5), generateFixture(5, { shape: 'modules' }));
  assert.throws(() => generateFixture(3, { shape: 'nope' }), RangeError);
  for (const shape of ['single-module', 'variadic']) {
    const sourceFile = ts.createSourceFile('f.ts', generateFixture(50, { shape }), ts.ScriptTarget.ES2022, true);
    const diagnostics =
      /** @type {{ parseDiagnostics?: readonly unknown[] }} */ (sourceFile).parseDiagnostics ?? [];
    assert.equal(diagnostics.length, 0, `syntactic diagnostics for ${shape}`);
  }
});

test('client: false omits the typed client and keeps the app identical', () => {
  const full = generateFixture(5);
  const appOnly = generateFixture(5, { client: false });
  assert.doesNotMatch(appOnly, /createTypedClient|@tupik\/client/);
  const appBody = (s) => s.slice(s.indexOf('export const app'), s.indexOf(';', s.indexOf('export const app')) + 1);
  assert.equal(appBody(appOnly), appBody(full));
  assert.equal(generateFixture(5, { client: true }), full);
});

test('applyTypeVariant rewrites only the WithRoute route member (Phase S)', () => {
  const member =
    'RouteTypeInfo<TMethod, JoinPath<TPrefix, TPath>, TSchema, InferRouteOutput<TSchema, TResult>, TErrors>';
  const dts = `type A = 1;\ntype WithRoute = X | ${member};\ntype B = 2;\n`;
  assert.equal(applyTypeVariant(dts, 'baseline'), dts);
  assert.equal(
    applyTypeVariant(dts, 'no-output'),
    dts.replace(member, 'RouteTypeInfo<TMethod, JoinPath<TPrefix, TPath>, TSchema, unknown, TErrors>'),
  );
  assert.equal(
    applyTypeVariant(dts, 'no-join'),
    dts.replace(member, 'RouteTypeInfo<TMethod, TPath, TSchema, InferRouteOutput<TSchema, TResult>, TErrors>'),
  );
  assert.equal(applyTypeVariant(dts, 'no-join'), applyTypeVariant(dts, 'no-join'));
  assert.deepEqual([...TYPE_VARIANTS], ['baseline', 'no-output', 'no-join']);
});

test('applyTypeVariant fails loudly when the member is missing or ambiguous', () => {
  const member =
    'RouteTypeInfo<TMethod, JoinPath<TPrefix, TPath>, TSchema, InferRouteOutput<TSchema, TResult>, TErrors>';
  assert.throws(() => applyTypeVariant('type WithRoute = never;', 'no-output'), /found 0/);
  assert.throws(() => applyTypeVariant(`${member}${member}`, 'no-join'), /found 2/);
  assert.throws(() => applyTypeVariant(member, 'nope'), RangeError);
});

test("handler 'object' returns a plain object literal; default stays byte-identical to 'json' (Phase T)", () => {
  assert.equal(generateFixture(5), generateFixture(5, { handler: 'json' }));
  assert.equal(generateFixture(5, { shape: 'variadic' }), generateFixture(5, { shape: 'variadic', handler: 'json' }));
  const source = generateFixture(3, { handler: 'object' });
  assert.equal((source.match(/handler: \(\) => \(\{ route: \d+ \}\)/g) ?? []).length, 3);
  assert.doesNotMatch(source, /ctx\.json/);
  const paths = [...source.matchAll(/\.(?:get|post)\('([^']+)', \{ access: 'public', handler/g)].map((m) => m[1]);
  assert.deepEqual(paths, ['/r/0', '/r/1', '/r/2/:id']);
  for (const shape of ['modules', 'single-module', 'variadic']) {
    const sourceFile = ts.createSourceFile('f.ts', generateFixture(50, { shape, handler: 'object' }), ts.ScriptTarget.ES2022, true);
    const diagnostics =
      /** @type {{ parseDiagnostics?: readonly unknown[] }} */ (sourceFile).parseDiagnostics ?? [];
    assert.equal(diagnostics.length, 0, `syntactic diagnostics for ${shape}/object`);
  }
  assert.throws(() => generateFixture(3, { handler: 'nope' }), RangeError);
});

test('instantiation guard fails the run when a size exceeds TUPIK_TYPES_MAX_INSTANTIATIONS', () => {
  const run = (max) =>
    spawnSync(process.execPath, ['benchmarks/types/run.mjs', '20'], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      encoding: 'utf8',
      env: { ...process.env, TUPIK_TYPES_MAX_MS: '600000', TUPIK_TYPES_MAX_INSTANTIATIONS: String(max) },
    });
  const failing = run(1);
  assert.equal(failing.status, 1, failing.stdout + failing.stderr);
  assert.match(failing.stderr, /instantiations \(> TUPIK_TYPES_MAX_INSTANTIATIONS=1\)/);

  const passing = run(10_000_000);
  assert.equal(passing.status, 0, passing.stdout + passing.stderr);
  assert.match(passing.stdout, /instantiations <= 10000000/);
  assert.match(passing.stdout, /^Tupik @tupik\/core \d+\.\d+\.\d+\S* · @tupik\/client \d+\.\d+\.\d+\S* · commit \S+ · Node v/);
});

test('time guard fails the run when a size exceeds TUPIK_TYPES_MAX_MS', () => {
  const { status, stderr } = spawnSync(process.execPath, ['benchmarks/types/run.mjs', '20'], {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    encoding: 'utf8',
    env: { ...process.env, TUPIK_TYPES_MAX_MS: '0.001' },
  });
  assert.equal(status, 1, stderr);
  assert.match(stderr, /FAIL: 20 routes took \d+ ms total \(> TUPIK_TYPES_MAX_MS=0\.001\)/);
});

test('writes the cost table to the job summary of GitHub Actions', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tupik-summary-'));
  try {
    const summary = join(dir, 'summary.md');
    const { status, stdout } = spawnSync(process.execPath, ['benchmarks/types/run.mjs', '20'], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      encoding: 'utf8',
      env: { ...process.env, TUPIK_TYPES_MAX_MS: '600000', GITHUB_STEP_SUMMARY: summary },
    });
    assert.equal(status, 0);
    const text = readFileSync(summary, 'utf8');
    assert.match(text, /^### Typed-app cost, shape: modules\n\n\| routes \| check ms \| total ms \| instantiations \| types \|\n/);
    assert.ok(stdout.includes(text.split('\n\n')[1] ?? 'no table'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the guards judge the largest size, whatever the order of the arguments', () => {
  const run = (sizes, env) =>
    spawnSync(process.execPath, ['benchmarks/types/run.mjs', ...sizes], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      encoding: 'utf8',
      env: { ...process.env, TUPIK_TYPES_MAX_MS: '600000', ...env },
    });
  const instantiations = (stdout, routes) => Number(new RegExp(`^\\| ${routes} \\| \\S+ \\| \\S+ \\| (\\d+) \\|`, 'm').exec(stdout)?.[1]);
  const ascending = run(['5', '40'], {});
  assert.equal(ascending.status, 0, ascending.stderr);
  const [small, large] = [instantiations(ascending.stdout, 5), instantiations(ascending.stdout, 40)];
  assert.ok(small < large, ascending.stdout);
  // A limit between the two: only the large size exceeds it.
  for (const sizes of [['5', '40'], ['40', '5']]) {
    const { status, stderr } = run(sizes, { TUPIK_TYPES_MAX_INSTANTIATIONS: String(large - 1) });
    assert.equal(status, 1, sizes.join(' '));
    assert.match(stderr, /FAIL: 40 routes/);
  }
});

test('an invalid limit or size stops the run instead of turning the guard off', () => {
  const run = (sizes, env) =>
    spawnSync(process.execPath, ['benchmarks/types/run.mjs', ...sizes], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      encoding: 'utf8',
      env: { ...process.env, ...env },
    });
  for (const name of ['TUPIK_TYPES_MAX_MS', 'TUPIK_TYPES_MAX_INSTANTIATIONS']) {
    const { status, stderr, stdout } = run(['5'], { [name]: '4s' });
    assert.equal(status, 1, stdout);
    assert.match(stderr, new RegExp(`${name}="4s" is not a positive number`));
  }
  for (const size of ['50x', '0', '-5', '1.5']) {
    const { status, stderr } = run([size], {});
    assert.equal(status, 1, size);
    assert.match(stderr, /is not a number of routes/);
  }
});

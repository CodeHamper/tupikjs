import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultSpawn, defaultSpawnCapture, runTupikCli } from '../tupik-cli.js';
import type { TupikCliDeps } from '../tupik-cli.js';
import { snapshotContract } from '../index.js';
import { secureApp } from './fixtures.js';

interface Harness {
  deps: TupikCliDeps;
  lines: string[];
  files: Map<string, string>;
  spawned: string[][];
  captured: string[][];
  capture: { code: number; stdout: string; stderr: string };
}

const EMPTY_LINT = JSON.stringify({ diagnostics: [], fileCount: 0, errorCount: 0, warningCount: 0 });

function harness(files: Record<string, string> = {}, spawnCode = 0, capture?: { code: number; stdout: string; stderr: string }): Harness {
  const lines: string[] = [];
  const stored = new Map(Object.entries(files));
  const spawned: string[][] = [];
  const captured: string[][] = [];
  const captureResult = capture ?? { code: 0, stdout: EMPTY_LINT, stderr: '' };
  const h: Harness = {
    lines,
    files: stored,
    spawned,
    captured,
    capture: captureResult,
    deps: {
      cwd: '/work',
      stdout: (line) => { lines.push(line); },
      stderr: (line) => { lines.push(line); },
      loadModule: async () => ({ app: secureApp() }),
      readFile: async (path) => {
        const value = stored.get(path);
        if (value === undefined) throw new Error(`ENOENT ${path}`);
        return value;
      },
      writeFile: async (path, data) => { stored.set(path, data); },
      spawn: async (command, args) => {
        spawned.push([command, ...args]);
        return spawnCode;
      },
      spawnCapture: async (command, args) => {
        captured.push([command, ...args]);
        return h.capture;
      },
    },
  };
  return h;
}

describe('tupik audit', () => {
  it('prints the text report and fails on errors by default', async () => {
    const h = harness();
    expect(await runTupikCli(['audit', './app.mjs'], h.deps)).toBe(1);
    expect(h.lines.join('\n')).toMatch(/ERROR +public-sensitive-data +POST \/accounts/);
    expect(h.lines.join('\n').split('\n').at(-1)).toBe('6 routes: 1 error, 5 warnings, 6 notes');
  });

  it('honours --fail-on and --disable', async () => {
    const h = harness();
    expect(await runTupikCli(['audit', './app.mjs', '--fail-on', 'none'], h.deps)).toBe(0);
    expect(await runTupikCli(['audit', './app.mjs', '--disable', 'public-sensitive-data'], h.deps)).toBe(0);
    expect(await runTupikCli(['audit', './app.mjs', '--disable', 'public-sensitive-data', '--fail-on', 'warning'], h.deps)).toBe(1);
  });

  it('writes JSON and SARIF reports with --out', async () => {
    const h = harness();
    await runTupikCli(['audit', './app.mjs', '--format', 'sarif', '--out', 'audit.sarif', '--fail-on', 'none'], h.deps);
    const sarif = JSON.parse(h.files.get('/work/audit.sarif') ?? '{}') as { runs: { results: { locations: { physicalLocation: { artifactLocation: { uri: string } } }[] }[] }[] };
    expect(sarif.runs[0]?.results[0]?.locations[0]?.physicalLocation.artifactLocation.uri).toBe('app.mjs');
    await runTupikCli(['audit', './app.mjs', '--format', 'json', '--fail-on', 'none'], h.deps);
    expect(JSON.parse(h.lines.at(-1) ?? '{}')).toMatchObject({ routes: 6, counts: { error: 1 } });
  });

  it('compares with --baseline', async () => {
    const baseline = snapshotContract(secureApp());
    const h = harness({ '/work/contract.json': JSON.stringify({ ...baseline, routes: [...baseline.routes, { method: 'GET', path: '/gone', request: { body: false, query: false, params: false, headers: false }, responses: [] }] }) });
    expect(await runTupikCli(['audit', './app.mjs', '--baseline', 'contract.json', '--disable', 'public-sensitive-data'], h.deps)).toBe(1);
    expect(h.lines.join('\n')).toMatch(/breaking-change +GET \/gone/);
  });

  it('rejects bad options with usage (exit 2)', async () => {
    const h = harness();
    expect(await runTupikCli(['audit', './app.mjs', '--fail-on', 'sometimes'], h.deps)).toBe(2);
    expect(h.lines[0]).toBe('error: --fail-on must be one of error, warning, note, none (got "sometimes")');
    expect(await runTupikCli(['audit', './app.mjs', '--disable', 'nope'], harness().deps)).toBe(2);
    expect(await runTupikCli(['audit'], harness().deps)).toBe(2);
  });

  it('rejects unknown or misplaced options instead of ignoring them (a typo must not pass CI)', async () => {
    const h = harness();
    expect(await runTupikCli(['audit', './app.mjs', '--fail-onn', 'warning'], h.deps)).toBe(2);
    expect(h.lines[0]).toBe('error: unknown option --fail-onn for "audit"');
    expect(await runTupikCli(['audit', './app.mjs', '--strict'], harness().deps)).toBe(2);
    expect(await runTupikCli(['data-map', './app.mjs', '--stict'], harness().deps)).toBe(2);
    expect(await runTupikCli(['data-map', './app.mjs', '--fail-on', 'error'], harness().deps)).toBe(2);
    expect(await runTupikCli(['contract', 'check', './app.mjs', '--baseline', 'c.json', '--fail-on', 'error'], harness().deps)).toBe(2);
  });
});

describe('tupik data-map', () => {
  it('prints Markdown to stdout by default', async () => {
    const h = harness();
    expect(await runTupikCli(['data-map', './app.mjs'], h.deps)).toBe(0);
    expect(h.lines.join('\n')).toContain('| POST /accounts | public |');
  });

  it('writes <out>.md and <out>.json, merging --config', async () => {
    const h = harness({ '/work/privacy.json': JSON.stringify({ routes: { 'POST /accounts': { purpose: 'Sign-up', legalBasis: 'Contract' } } }) });
    expect(await runTupikCli(['data-map', './app.mjs', '--config', 'privacy.json', '--out', 'docs/data-map.md'], h.deps)).toBe(0);
    expect(h.files.get('/work/docs/data-map.md')).toContain('| Sign-up | Contract |');
    expect(JSON.parse(h.files.get('/work/docs/data-map.json') ?? '{}')).toMatchObject({ unannotated: ['GET /notes/:id'] });
    expect(h.lines.at(-1)).toBe('data map written: docs/data-map.md, docs/data-map.json (2 routes, 1 without legal basis)');
  });

  it('fails with --strict while a route lacks purpose or legal basis', async () => {
    expect(await runTupikCli(['data-map', './app.mjs', '--strict'], harness().deps)).toBe(1);
  });
});

describe('tupik dispatch', () => {
  it('runs the contract commands', async () => {
    const h = harness();
    expect(await runTupikCli(['contract', 'snapshot', './app.mjs', '--out', 'c.json'], h.deps)).toBe(0);
    expect(h.lines.at(-1)).toBe('snapshot written: c.json (6 routes)');
  });

  it('delegates other commands to tupik-<command> binaries', async () => {
    const h = harness({}, 1);
    expect(await runTupikCli(['fuzz', './app.mjs', '--seed', '7'], h.deps)).toBe(1);
    expect(h.spawned).toEqual([['tupik-fuzz', './app.mjs', '--seed', '7']]);
  });

  it('explains which package provides a missing command', async () => {
    const h = harness();
    h.deps.spawn = async () => { throw Object.assign(new Error('spawn tupik-lint ENOENT'), { code: 'ENOENT' }); };
    expect(await runTupikCli(['lint'], h.deps)).toBe(3);
    expect(h.lines[0]).toBe('error: tupik lint needs tupik-lint: install @tupik/lint');
  });

  it('prints help without a command', async () => {
    const h = harness();
    expect(await runTupikCli(['--help'], h.deps)).toBe(0);
    expect(h.lines[0]).toMatch(/^Usage: tupik <command>/);
    expect(await runTupikCli([], harness().deps)).toBe(2);
  });

  it('ships a bin that runs the built CLI', () => {
    const source = readFileSync(new URL('../../bin/tupik.mjs', import.meta.url), 'utf8');
    expect(source).toContain("import { runTupikCli } from '../dist/cli.mjs'");
  });
});

describe('tupik routes', () => {
  it('lists every route with access, auth and sensitive data', async () => {
    const h = harness();
    expect(await runTupikCli(['routes', './app.mjs'], h.deps)).toBe(0);
    const text = h.lines.join('\n');
    expect(text).toMatch(/^METHOD +PATH +ACCESS +AUTH +DATA \/ TAGS/);
    expect(text).toMatch(/POST +\/accounts +public +none +body\.email \(pii\).*rate-limited/);
    expect(text).toMatch(/GET +\/notes\/:id +owner +required/);
    expect(text.split('\n').at(-1)).toBe('6 routes');
  });

  it('prints JSON with --format json', async () => {
    const h = harness();
    await runTupikCli(['routes', './app.mjs', '--format', 'json'], h.deps);
    const rows = JSON.parse(h.lines.join('\n')) as { method: string; path: string; access: string; tags: string[] }[];
    expect(rows).toHaveLength(6);
    expect(rows[0]).toMatchObject({ method: 'POST', path: '/accounts', access: 'public' });
    expect(rows[0]?.tags).toContain('rate-limited');
  });
});

describe('tupik request', () => {
  const answer = (h: Harness) => JSON.parse(h.lines.join('\n')) as { status: number; headers: Record<string, string>; body: unknown };

  it('calls the app in process and prints status, headers and body', async () => {
    const h = harness();
    expect(await runTupikCli(['request', './app.mjs', 'get', '/notes', '--header', 'x-user: u1'], h.deps)).toBe(0);
    expect(answer(h)).toMatchObject({ status: 200, body: [] });
    expect(answer(h).headers['content-type']).toContain('application/json');
  });

  it('answers 401 without the header, as the app would', async () => {
    const h = harness();
    expect(await runTupikCli(['request', './app.mjs', 'GET', '/notes'], h.deps)).toBe(0);
    expect(answer(h).status).toBe(401);
  });

  it('sends a JSON body inline or from a file', async () => {
    const inline = harness();
    await runTupikCli(['request', './app.mjs', 'POST', '/accounts', '--body', '{"email":"a@b.c","password":"long enough"}'], inline.deps);
    const fromFile = harness({ '/work/body.json': '{"email":"a@b.c","password":"long enough"}' });
    await runTupikCli(['request', './app.mjs', 'POST', '/accounts', '--body', '@body.json'], fromFile.deps);
    expect(answer(inline).status).toBe(answer(fromFile).status);
    expect(answer(inline).status).not.toBe(415);
  });

  it('keeps a text body as text and an empty one as null', async () => {
    const text = harness();
    text.deps.loadModule = async () => ({ app: { fetch: async () => new Response('hi', { headers: { 'content-type': 'text/plain' } }), routes: [] } });
    await runTupikCli(['request', './app.mjs', 'GET', '/'], text.deps);
    expect(answer(text).body).toBe('hi');
    const empty = harness();
    empty.deps.loadModule = async () => ({ app: { fetch: async () => new Response(null, { status: 204 }), routes: [] } });
    await runTupikCli(['request', './app.mjs', 'DELETE', '/x'], empty.deps);
    expect(answer(empty)).toMatchObject({ status: 204, body: null });
    const broken = harness();
    broken.deps.loadModule = async () => ({ app: { fetch: async () => new Response('{', { headers: { 'content-type': 'application/json' } }), routes: [] } });
    await runTupikCli(['request', './app.mjs', 'GET', '/'], broken.deps);
    expect(answer(broken).body).toBe('{');
  });

  it('rejects a bad method, path, header or body with exit 2', async () => {
    for (const argv of [
      ['request', './app.mjs'],
      ['request', './app.mjs', 'FETCH', '/'],
      ['request', './app.mjs', 'GET', 'notes'],
      ['request', './app.mjs', 'GET', '/notes', '--header', 'no-colon'],
      ['request', './app.mjs', 'POST', '/notes', '--body', '{oops'],
      ['request', './app.mjs', 'GET', '/notes', '--format', 'json'],
    ]) {
      expect(await runTupikCli(argv, harness().deps)).toBe(2);
    }
  });

  it('fails with exit 3 when the module app cannot be called', async () => {
    const h = harness();
    h.deps.loadModule = async () => ({ app: { routes: [] } });
    expect(await runTupikCli(['request', './app.mjs', 'GET', '/'], h.deps)).toBe(3);
    expect(h.lines.join('\n')).toContain('no fetch(request) method');
  });
});


describe('tupik scan', () => {
  const lintWithFinding = JSON.stringify({
    diagnostics: [{ ruleId: 'tupik/no-sql-injection', severity: 'warning', message: 'sql built from query', file: 'src/app.ts', line: 7, column: 3, endLine: 7, endColumn: 20 }],
    fileCount: 4,
    errorCount: 0,
    warningCount: 1,
  });

  it('runs audit and tupik-lint with the security preset and combines the report', async () => {
    const h = harness({}, 0, { code: 1, stdout: lintWithFinding, stderr: '' });
    expect(await runTupikCli(['scan', './app.mjs'], h.deps)).toBe(1);
    expect(h.captured).toEqual([['tupik-lint', '.', '--format', 'json', '--preset', 'security']]);
    const text = h.lines.join('\n');
    expect(text).toContain('tupik scan: ./app.mjs (preset security, fail-on error)');
    expect(text).toMatch(/tupik\/no-sql-injection\s+src\/app\.ts:7:3/);
    expect(text.split('\n').at(-1)).toMatch(/^scan: \d+ findings: 1 error, 6 warnings, 6 notes \(FAIL\)$/);
  });

  it('passes --target, --preset, --lint-config and --fail-on to lint and the gate', async () => {
    const h = harness({ '/work/tupik-lint.config.json': '{}' });
    expect(await runTupikCli(['scan', './app.mjs', '--target', 'src', '--preset', 'strict', '--lint-config', 'tupik-lint.config.json', '--fail-on', 'error'], h.deps)).toBe(1);
    expect(h.captured).toEqual([['tupik-lint', 'src', '--format', 'json', '--preset', 'strict', '--config', 'tupik-lint.config.json']]);
    expect(await runTupikCli(['scan', './app.mjs', '--fail-on', 'none'], harness().deps)).toBe(0);
  });

  it('writes JSON and SARIF reports with --out', async () => {
    const h = harness({}, 0, { code: 1, stdout: lintWithFinding, stderr: '' });
    expect(await runTupikCli(['scan', './app.mjs', '--format', 'json', '--out', 'scan.json', '--fail-on', 'none'], h.deps)).toBe(0);
    const json = JSON.parse(h.files.get('/work/scan.json') ?? '{}') as { version: number; counts: { warning: number }; lint: { diagnostics: unknown[] } };
    expect(json).toMatchObject({ version: 1, counts: { warning: 6 }, lint: { diagnostics: [{ ruleId: 'tupik/no-sql-injection' }] } });
    expect(h.lines.at(-1)).toBe('scan written: scan.json (13 findings in 6 routes)');
    expect(await runTupikCli(['scan', './app.mjs', '--format', 'sarif', '--out', 'scan.sarif', '--fail-on', 'none'], h.deps)).toBe(0);
    const sarif = JSON.parse(h.files.get('/work/scan.sarif') ?? '{}') as { version: string; runs: { tool: { driver: { name: string } } }[] };
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs.map((run) => run.tool.driver.name)).toEqual(['tupik-audit', 'tupik-lint']);
  });

  it('includes strict data-map findings when --data-map-config is given', async () => {
    const h = harness({ '/work/privacy.json': JSON.stringify({ routes: { 'POST /accounts': { purpose: 'Sign-up', legalBasis: 'Contract' } } }) });
    expect(await runTupikCli(['scan', './app.mjs', '--data-map-config', 'privacy.json', '--fail-on', 'warning'], h.deps)).toBe(1);
    const text = h.lines.join('\n');
    expect(text).toMatch(/data-map\/missing-legal-basis\s+GET \/notes\/:id/);
    expect(text).toContain('data-map: 2 routes: 1 route without legal basis');
  });

  it('fails with exit 3 when lint is missing, fails or returns invalid JSON', async () => {
    const missing = harness();
    missing.deps.spawnCapture = async () => { throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' }); };
    expect(await runTupikCli(['scan', './app.mjs'], missing.deps)).toBe(3);
    expect(missing.lines[0]).toBe('error: tupik scan needs tupik-lint: install @tupik/lint');

    const failed = harness({}, 0, { code: 2, stdout: '', stderr: 'unknown preset' });
    expect(await runTupikCli(['scan', './app.mjs'], failed.deps)).toBe(3);
    expect(failed.lines[0]).toContain('tupik scan: tupik-lint failed with exit code 2 (unknown preset)');

    const invalid = harness({}, 0, { code: 0, stdout: 'not-json', stderr: '' });
    expect(await runTupikCli(['scan', './app.mjs'], invalid.deps)).toBe(3);
    expect(invalid.lines[0]).toBe('error: tupik scan: tupik-lint returned invalid JSON');
  });

  it('rejects unknown options and prints help', async () => {
    expect(await runTupikCli(['scan', './app.mjs', '--strict'], harness().deps)).toBe(2);
    const h = harness();
    expect(await runTupikCli(['scan', '--help'], h.deps)).toBe(0);
    expect(h.lines.join('\n')).toContain('scan <module>');
  });
});


describe('external runner defaults', () => {
  it('runs and captures a real child process', async () => {
    expect(await defaultSpawn(process.execPath, ['-e', 'process.exit(0)'])).toBe(0);
    const captured = await defaultSpawnCapture(process.execPath, ['-e', 'process.stdout.write("out");process.stderr.write("err");process.exit(2)']);
    expect(captured).toEqual({ code: 2, stdout: 'out', stderr: 'err' });
    await expect(defaultSpawn('tupik-definitely-missing-binary', [])).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(defaultSpawnCapture('tupik-definitely-missing-binary', [])).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('uses the defaults for help and reports non-ENOENT failures from injected runners', async () => {
    const lines: string[] = [];
    expect(await runTupikCli(['--help'], { stdout: (line) => lines.push(line), stderr: (line) => lines.push(line) })).toBe(0);
    expect(lines[0]).toMatch(/^Usage: tupik/);

    const capture = harness();
    capture.deps.spawnCapture = async () => { throw new Error('capture broke'); };
    expect(await runTupikCli(['scan', './app.mjs'], capture.deps)).toBe(3);
    expect(capture.lines[0]).toBe('error: capture broke');

    const bare = harness({}, 0, { code: 2, stdout: '', stderr: '' });
    expect(await runTupikCli(['scan', './app.mjs'], bare.deps)).toBe(3);
    expect(bare.lines[0]).toBe('error: tupik scan: tupik-lint failed with exit code 2');

    const external = harness();
    external.deps.spawn = async () => { throw new Error('spawn broke'); };
    expect(await runTupikCli(['fuzz'], external.deps)).toBe(3);
    expect(external.lines[0]).toBe('error: spawn broke');
  });
});

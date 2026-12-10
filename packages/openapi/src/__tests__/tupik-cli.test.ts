import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runTupikCli } from '../tupik-cli.js';
import type { TupikCliDeps } from '../tupik-cli.js';
import { snapshotContract } from '../index.js';
import { secureApp } from './fixtures.js';

interface Harness {
  deps: TupikCliDeps;
  lines: string[];
  files: Map<string, string>;
  spawned: string[][];
}

function harness(files: Record<string, string> = {}, spawnCode = 0): Harness {
  const lines: string[] = [];
  const stored = new Map(Object.entries(files));
  const spawned: string[][] = [];
  return {
    lines,
    files: stored,
    spawned,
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
    },
  };
}

describe('tupik audit', () => {
  it('prints the text report and fails on errors by default', async () => {
    const h = harness();
    expect(await runTupikCli(['audit', './app.mjs'], h.deps)).toBe(1);
    expect(h.lines.join('\n')).toMatch(/ERROR +public-sensitive-data +POST \/accounts/);
    expect(h.lines.join('\n').split('\n').at(-1)).toBe('6 routes: 1 error, 4 warnings, 2 notes');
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

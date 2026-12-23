import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { RouteSchema, StandardSchemaV1 } from '@tupik/core';
import {
  diffContracts,
  formatContractChanges,
  hasBreakingChanges,
  snapshotContract,
} from '../index.js';
import { runContractCli } from '../cli.js';
import type { ContractChange, ContractSnapshot } from '../index.js';

const schema: StandardSchemaV1 = { '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value }) } };

interface RouteLike { method: string; path: string; schema?: RouteSchema }

function appOf(...routes: RouteLike[]): { routes: readonly RouteLike[] } {
  return { routes };
}

function route(method: string, path: string, routeSchema?: RouteSchema): RouteLike {
  return routeSchema === undefined ? { method, path } : { method, path, schema: routeSchema };
}

function kinds(changes: readonly ContractChange[]): string[] {
  return changes.map((c) => `${c.severity}:${c.kind}:${c.method} ${c.path}${c.detail === undefined ? '' : `:${c.detail}`}`);
}

interface CliHarness {
  lines: string[];
  files: Map<string, string>;
  deps: Parameters<typeof runContractCli>[1];
}

function harness(modules: Record<string, unknown>, files: Record<string, string> = {}): CliHarness {
  const lines: string[] = [];
  const store = new Map(Object.entries(files));
  return {
    lines,
    files: store,
    deps: {
      stdout: (line) => { lines.push(line); },
      stderr: (line) => { lines.push(line); },
      loadModule: async (specifier) => {
        if (!(specifier in modules)) throw new Error(`cannot load ${specifier}`);
        return modules[specifier];
      },
      readFile: async (path) => {
        const data = store.get(path);
        if (data === undefined) throw new Error(`ENOENT: ${path}`);
        return data;
      },
      writeFile: async (path, data) => { store.set(path, data); },
    },
  };
}

describe('snapshotContract', () => {
  it('captures routes from a real Tupik app', () => {
    const app = createApp();
    app.register(createModule('/users').access('public').get('/:id', { handler: (ctx) => ctx.text('ok') }));
    const snap = snapshotContract(app);
    expect(snap.version).toBe(2);
    expect(snap.generatedWith).toBe('@tupik/openapi');
    expect(snap.routes).toEqual([
      {
        method: 'GET', path: '/users/:id', request: { body: false, query: false, params: false, headers: false }, responses: [],
        access: 'public', auth: 'none', dataClasses: [], errors: [], unshaped: [], rateLimited: false,
      },
    ]);
  });

  it('is deterministic and sorts routes by path then method', () => {
    const a = appOf(route('POST', '/b'), route('GET', '/b'), route('GET', '/a'));
    const b = appOf(route('GET', '/a'), route('GET', '/b'), route('POST', '/b'));
    const snapA = snapshotContract(a, { generatedWith: 'test' });
    expect(snapA.generatedWith).toBe('test');
    expect(snapA.routes.map((r) => `${r.method} ${r.path}`)).toEqual(['GET /a', 'GET /b', 'POST /b']);
    expect(JSON.stringify(snapA)).toBe(JSON.stringify(snapshotContract(b, { generatedWith: 'test' })));
  });

  it('sorts declared response status codes ascending', () => {
    const snap = snapshotContract(appOf(route('GET', '/x', { response: { 404: schema, 200: schema, 201: schema } })));
    expect(snap.routes[0]?.responses).toEqual([200, 201, 404]);
  });

  it('derives request flags from schema presence', () => {
    const snap = snapshotContract(appOf(route('POST', '/x', { body: schema, headers: schema })));
    expect(snap.routes[0]?.request).toEqual({ body: true, query: false, params: false, headers: true });
  });
});

describe('diffContracts', () => {
  it('reports no changes for identical snapshots', () => {
    const snap = snapshotContract(appOf(route('GET', '/a', { response: { 200: schema } })));
    expect(diffContracts(snap, snap)).toEqual([]);
  });

  it('reports route-added as compatible and route-removed as breaking', () => {
    const prev = snapshotContract(appOf(route('GET', '/a'), route('POST', '/users/:id')));
    const curr = snapshotContract(appOf(route('GET', '/a'), route('GET', '/health')));
    expect(kinds(diffContracts(prev, curr))).toEqual([
      'compatible:route-added:GET /health',
      'breaking:route-removed:POST /users/:id',
    ]);
  });

  it('reports response-removed as breaking and response-added as compatible', () => {
    const prev = snapshotContract(appOf(route('GET', '/a', { response: { 200: schema, 404: schema } })));
    const curr = snapshotContract(appOf(route('GET', '/a', { response: { 200: schema, 201: schema } })));
    expect(kinds(diffContracts(prev, curr))).toEqual([
      'compatible:response-added:GET /a:201',
      'breaking:response-removed:GET /a:404',
    ]);
  });

  it('reports request-schema-added as breaking and request-schema-removed as compatible', () => {
    const prev = snapshotContract(appOf(route('POST', '/a', { query: schema })));
    const curr = snapshotContract(appOf(route('POST', '/a', { body: schema })));
    expect(kinds(diffContracts(prev, curr))).toEqual([
      'breaking:request-schema-added:POST /a:body',
      'compatible:request-schema-removed:POST /a:query',
    ]);
  });

  it('reports method-removed (breaking) and method-added (compatible) on a surviving path', () => {
    const prev = snapshotContract(appOf(route('GET', '/a'), route('DELETE', '/a')));
    const curr = snapshotContract(appOf(route('GET', '/a'), route('PUT', '/a')));
    const changes = diffContracts(prev, curr);
    expect(kinds(changes)).toEqual([
      'breaking:method-removed:DELETE /a',
      'compatible:method-added:PUT /a',
    ]);
    expect(changes.some((c) => c.kind === 'route-removed' || c.kind === 'route-added')).toBe(false);
  });

  it('never emits duplicates even when snapshots repeat a route', () => {
    const prev: ContractSnapshot = {
      version: 1,
      generatedWith: 'test',
      routes: [
        { method: 'GET', path: '/a', request: { body: false, query: false, params: false, headers: false }, responses: [200] },
        { method: 'GET', path: '/a', request: { body: false, query: false, params: false, headers: false }, responses: [200] },
      ],
    };
    const curr = snapshotContract(appOf());
    expect(kinds(diffContracts(prev, curr))).toEqual(['breaking:route-removed:GET /a']);
  });
});

describe('hasBreakingChanges / formatContractChanges', () => {
  it('detects breaking changes', () => {
    expect(hasBreakingChanges([])).toBe(false);
    expect(hasBreakingChanges([{ kind: 'route-added', severity: 'compatible', method: 'GET', path: '/a' }])).toBe(false);
    expect(hasBreakingChanges([{ kind: 'route-removed', severity: 'breaking', method: 'GET', path: '/a' }])).toBe(true);
  });

  it('formats changes as human-readable lines', () => {
    expect(formatContractChanges([])).toBe('no changes');
    const text = formatContractChanges([
      { kind: 'route-removed', severity: 'breaking', method: 'POST', path: '/users/:id' },
      { kind: 'route-added', severity: 'compatible', method: 'GET', path: '/health' },
      { kind: 'response-added', severity: 'compatible', method: 'GET', path: '/a', detail: '201' },
    ]);
    expect(text.split('\n')).toEqual([
      'BREAKING route-removed POST /users/:id',
      'ok route-added GET /health',
      'ok response-added GET /a (201)',
    ]);
  });
});

describe('runContractCli', () => {
  const v1 = appOf(route('GET', '/health'), route('POST', '/users/:id', { body: schema, response: { 200: schema } }));
  const v2 = appOf(route('GET', '/health'));

  it('snapshot writes the JSON file and prints the route count', async () => {
    const h = harness({ './app.js': { default: v1 } });
    const code = await runContractCli(['snapshot', './app.js', '--out', 'contract.json'], h.deps);
    expect(code).toBe(0);
    const written = h.files.get('contract.json');
    expect(written).toBeDefined();
    expect(written?.endsWith('}\n')).toBe(true);
    expect(written).toBe(`${JSON.stringify(snapshotContract(v1), null, 2)}\n`);
    expect(h.lines).toEqual(['snapshot written: contract.json (2 routes)']);
  });

  it('snapshot accepts a named `app` export and resolves paths against cwd', async () => {
    const h = harness({ './app.js': { app: v2 } });
    h.deps = { ...h.deps, cwd: '/proj' };
    const code = await runContractCli(['snapshot', './app.js', '--out=out/c.json'], h.deps);
    expect(code).toBe(0);
    expect(h.files.has('/proj/out/c.json')).toBe(true);
    expect(h.lines).toEqual(['snapshot written: out/c.json (1 routes)']);
  });

  it('check returns 0 and prints "no changes" when contracts match', async () => {
    const h = harness({ './app.js': { default: v1 } }, { 'base.json': JSON.stringify(snapshotContract(v1)) });
    const code = await runContractCli(['check', './app.js', '--baseline', 'base.json', '--fail-on-breaking'], h.deps);
    expect(code).toBe(0);
    expect(h.lines).toEqual(['no changes']);
  });

  it('check returns 1 with --fail-on-breaking when a route was removed', async () => {
    const h = harness({ './app.js': { default: v2 } }, { 'base.json': JSON.stringify(snapshotContract(v1)) });
    const code = await runContractCli(['check', './app.js', '--baseline', 'base.json', '--fail-on-breaking'], h.deps);
    expect(code).toBe(1);
    expect(h.lines.join('\n')).toContain('BREAKING route-removed POST /users/:id');
  });

  it('check returns 0 without --fail-on-breaking on the same breaking change', async () => {
    const h = harness({ './app.js': { default: v2 } }, { 'base.json': JSON.stringify(snapshotContract(v1)) });
    const code = await runContractCli(['check', './app.js', '--baseline', 'base.json'], h.deps);
    expect(code).toBe(0);
    expect(h.lines.join('\n')).toContain('BREAKING route-removed POST /users/:id');
  });

  it('no args or unknown command prints usage and returns 2', async () => {
    const h = harness({});
    expect(await runContractCli([], h.deps)).toBe(2);
    expect(h.lines.join('\n')).toContain('Usage: tupik-contract');
    h.lines.length = 0;
    expect(await runContractCli(['frobnicate'], h.deps)).toBe(2);
    expect(h.lines.join('\n')).toContain('Usage: tupik-contract');
  });

  it('rejects an unknown option, so a misspelled --fail-on-breaking cannot turn the gate off', async () => {
    const h = harness({ './app.js': { default: v2 } }, { 'base.json': JSON.stringify(snapshotContract(v1)) });
    expect(await runContractCli(['check', './app.js', '--baseline', 'base.json', '--fail-on-braking'], h.deps)).toBe(2);
    expect(h.lines[0]).toBe('error: unknown option --fail-on-braking for "check"');
    expect(await runContractCli(['snapshot', './app.js', '--out', 'c.json', '--fail-on-breaking'], harness({ './app.js': { default: v1 } }).deps)).toBe(2);
  });

  it('missing required flags print usage and return 2', async () => {
    const h = harness({ './app.js': { default: v1 } });
    expect(await runContractCli(['snapshot', './app.js'], h.deps)).toBe(2);
    expect(h.lines[0]).toBe('error: missing --out <file>');
  });

  it('invalid baseline returns 3 with an error: prefix', async () => {
    const h = harness({ './app.js': { default: v1 } }, { 'base.json': JSON.stringify({ version: 3, routes: [] }), 'bad.json': '{nope' });
    expect(await runContractCli(['check', './app.js', '--baseline', 'base.json'], h.deps)).toBe(3);
    expect(h.lines).toHaveLength(1);
    expect(h.lines[0]).toMatch(/^error: invalid baseline/);
    h.lines.length = 0;
    expect(await runContractCli(['check', './app.js', '--baseline', 'bad.json'], h.deps)).toBe(3);
    expect(h.lines[0]).toMatch(/^error: /);
    h.lines.length = 0;
    expect(await runContractCli(['check', './app.js', '--baseline', 'missing.json'], h.deps)).toBe(3);
    expect(h.lines[0]).toMatch(/^error: .*ENOENT/);
  });

  it('malformed route in baseline returns 3 with an error: prefix', async () => {
    const malformed = JSON.stringify({
      version: 1,
      routes: [{ method: 'GET', path: '/a', request: { body: 'yes' }, responses: [200] }],
    });
    const h = harness({ './app.js': { default: v1 } }, { 'base.json': malformed });
    expect(await runContractCli(['check', './app.js', '--baseline', 'base.json'], h.deps)).toBe(3);
    expect(h.lines).toHaveLength(1);
    expect(h.lines[0]).toMatch(/^error: invalid baseline/);
  });

  it('module without routes returns 3', async () => {
    const h = harness({ './empty.js': { default: { hello: 'world' } }, './none.js': {} });
    expect(await runContractCli(['snapshot', './empty.js', '--out', 'c.json'], h.deps)).toBe(3);
    expect(h.lines[0]).toMatch(/^error: .*routes/);
    h.lines.length = 0;
    expect(await runContractCli(['snapshot', './none.js', '--out', 'c.json'], h.deps)).toBe(3);
    expect(h.lines[0]).toMatch(/^error: /);
    expect(h.files.has('c.json')).toBe(false);
  });

  it('module load failures return 3 instead of throwing', async () => {
    const h = harness({});
    expect(await runContractCli(['snapshot', './missing.js', '--out', 'c.json'], h.deps)).toBe(3);
    expect(h.lines[0]).toBe('error: cannot load ./missing.js');
  });
});

describe('bin/contract-cli.mjs', () => {
  it('exists, has a node shebang and imports ../dist/cli.mjs', () => {
    const source = readFileSync(new URL('../../bin/contract-cli.mjs', import.meta.url), 'utf8');
    expect(source.startsWith('#!/usr/bin/env node\n')).toBe(true);
    expect(source).toContain('../dist/cli.mjs');
  });
});

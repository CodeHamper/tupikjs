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

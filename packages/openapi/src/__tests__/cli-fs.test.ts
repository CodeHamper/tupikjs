import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runContractCli } from '../cli.js';

// Exercises the CLI with its real defaults: dynamic import() of the app module and
// node:fs reads/writes (only stdout is captured). The module exports an app-like
// object, which is exactly the shape the CLI accepts (`routes` with method/path).
const APP_V1 = `export const app = { routes: [
  { method: 'GET', path: '/users/:id', schema: { params: {}, response: { 200: {} } } },
  { method: 'POST', path: '/users' },
] };\n`;
const APP_V2 = `export default { routes: [{ method: 'POST', path: '/users' }] };\n`;

let dir: string;
let lines: string[];
const stdout = (line: string): void => { lines.push(line); };

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'tupik-contract-cli-'));
  lines = [];
  await writeFile(join(dir, 'app-v1.mjs'), APP_V1);
  await writeFile(join(dir, 'app-v2.mjs'), APP_V2);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('tupik-contract with real filesystem and import()', () => {
  it('snapshot + check with absolute paths, creating nested output dirs', async () => {
    const out = join(dir, 'nested', 'deeper', 'contract.json');
    expect(await runContractCli(['snapshot', join(dir, 'app-v1.mjs'), '--out', out], { stdout, stderr: stdout })).toBe(0);
    const snapshot = JSON.parse(await readFile(out, 'utf8')) as { routes: { method: string; path: string }[] };
    expect(snapshot.routes.map((r) => `${r.method} ${r.path}`)).toEqual(['POST /users', 'GET /users/:id']);

    expect(await runContractCli(['check', join(dir, 'app-v1.mjs'), '--baseline', out, '--fail-on-breaking'], { stdout, stderr: stdout })).toBe(0);
    expect(lines.at(-1)).toBe('no changes');

    expect(await runContractCli(['check', join(dir, 'app-v2.mjs'), '--baseline', out, '--fail-on-breaking'], { stdout, stderr: stdout })).toBe(1);
    expect(lines.at(-1)).toContain('GET /users/:id');
  });

  it('resolves relative module and file paths against `cwd`', async () => {
    expect(await runContractCli(['snapshot', './app-v1.mjs', '--out', 'out/c.json'], { stdout, stderr: stdout, cwd: dir + '/' })).toBe(0);
    expect(lines).toEqual(['snapshot written: out/c.json (2 routes)']);
    expect(JSON.parse(await readFile(join(dir, 'out', 'c.json'), 'utf8'))).toMatchObject({ version: 1 });
    expect(await runContractCli(['check', './app-v1.mjs', '--baseline', 'out/c.json'], { stdout, stderr: stdout, cwd: dir })).toBe(0);
  });

  it('loads a bare relative path (`app-v1.mjs`, as package.json scripts write it) as a file', async () => {
    expect(await runContractCli(['snapshot', 'app-v1.mjs', '--out', 'c.json'], { stdout, stderr: stdout, cwd: dir })).toBe(0);
    expect(lines).toEqual(['snapshot written: c.json (2 routes)']);
  });

  it('still imports a bare name that is not a file here as a package', async () => {
    expect(await runContractCli(['snapshot', 'no-such-package-here', '--out', 'c.json'], { stdout, stderr: stdout, cwd: dir })).toBe(3);
    expect(lines.at(-1)).toMatch(/^error: .*no-such-package-here/);
  });

  it('reports a baseline that is not JSON as an error (exit 3)', async () => {
    await writeFile(join(dir, 'bad.json'), '{ not json');
    const code = await runContractCli(['check', './app-v1.mjs', '--baseline', 'bad.json'], { stdout, stderr: stdout, cwd: dir });
    expect(code).toBe(3);
    expect(lines.at(-1)).toMatch(/^error: invalid baseline: bad\.json is not valid JSON/);
  });

  it('reports a missing baseline file as an error (exit 3)', async () => {
    const code = await runContractCli(['check', './app-v1.mjs', '--baseline', 'missing.json'], { stdout, stderr: stdout, cwd: dir });
    expect(code).toBe(3);
    expect(lines.at(-1)).toMatch(/^error: .*ENOENT/);
  });

  it('imports bare specifiers as packages and rejects modules without an app (exit 3)', async () => {
    const code = await runContractCli(['snapshot', 'node:path', '--out', join(dir, 'x.json')], { stdout, stderr: stdout });
    expect(code).toBe(3);
    expect(lines.at(-1)).toBe('error: module "node:path" must export a Tupik app with `routes` as `default` or `app`');
  });

  it('writes errors and usage to stderr so stdout carries only the output', async () => {
    const out: string[] = [];
    const err: string[] = [];
    const code = await runContractCli(['snapshot', './app-v1.mjs', '--out'], { stdout: (l) => { out.push(l); }, stderr: (l) => { err.push(l); }, cwd: dir });
    expect(code).toBe(2);
    expect(out).toEqual([]);
    expect(err[0]).toBe('error: missing value for --out');
    expect(err[1]).toMatch(/^Usage: tupik-contract/);
  });

  it('prints usage for --help and for a value flag without a value', async () => {
    expect(await runContractCli(['--help'], { stdout, stderr: stdout })).toBe(0);
    expect(lines[0]).toMatch(/^Usage: tupik-contract/);
    lines = [];
    expect(await runContractCli(['snapshot', './app-v1.mjs', '--out'], { stdout, stderr: stdout, cwd: dir })).toBe(2);
    expect(lines[0]).toBe('error: missing value for --out');
    expect(lines[1]).toMatch(/^Usage: tupik-contract/);
  });
});

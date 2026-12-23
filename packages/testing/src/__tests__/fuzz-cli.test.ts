import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runFuzzCli } from '../cli.js';
import { notesApp } from './fixtures.js';

function harness(files: Record<string, string>, app = notesApp()) {
  const lines: string[] = [];
  const written = new Map<string, string>();
  return {
    lines,
    written,
    deps: {
      cwd: '/work',
      stdout: (line: string) => { lines.push(line); },
      stderr: (line: string) => { lines.push(line); },
      loadModule: async () => ({ default: app }),
      readFile: async (path: string) => {
        const value = files[path];
        if (value === undefined) throw new Error(`ENOENT ${path}`);
        return value;
      },
      writeFile: async (path: string, data: string) => { written.set(path, data); },
    },
  };
}

const files = {
  '/work/principals.json': JSON.stringify({ owner: { headers: { 'x-user': 'ana' } }, other: { headers: { 'x-user': 'bia' } } }),
  '/work/fixtures.json': JSON.stringify({ 'GET /shared/:id': { params: { id: 'n1' } }, 'GET /notes/:id': { params: { id: 'n1' } } }),
};

describe('tupik-fuzz', () => {
  it('passes on a correct app', async () => {
    const h = harness(files);
    const code = await runFuzzCli(['./app.mjs', '--principals', 'principals.json', '--fixtures', 'fixtures.json', '--seed', '3', '--runs', '5'], h.deps);
    expect(h.lines.at(-1)).toMatch(/^\d+ cases on 5 routes \(seed 3\): 0 failures$/);
    expect(code).toBe(0);
  });

  it('exits 1 with the failures and writes JSON with --out', async () => {
    const h = harness(files, notesApp({ leaky: true }));
    const code = await runFuzzCli(['./app.mjs', '--principals', 'principals.json', '--fixtures', 'fixtures.json', '--format', 'json', '--out', 'fuzz.json'], h.deps);
    expect(code).toBe(1);
    const report = JSON.parse(h.written.get('/work/fuzz.json') ?? '{}') as { failures: { reason: string }[]; log?: unknown };
    expect(report.failures.map((f) => f.reason)).toContain('cross-access');
    expect(report).not.toHaveProperty('log');
  });

  it('validates the options (exit 2)', async () => {
    expect(await runFuzzCli(['./app.mjs', '--seed', 'abc'], harness(files).deps)).toBe(2);
    expect(await runFuzzCli([], harness(files).deps)).toBe(2);
    const h = harness({ '/work/p.json': '{"owner": 1}' });
    expect(await runFuzzCli(['./app.mjs', '--principals', 'p.json'], h.deps)).toBe(3);
    expect(h.lines[0]).toBe('error: invalid principals: owner must be { headers?, cookies? }');
  });

  it('rejects an unknown option instead of fuzzing with defaults (exit 2)', async () => {
    const h = harness(files);
    expect(await runFuzzCli(['./app.mjs', '--principal', 'principals.json'], h.deps)).toBe(2);
    expect(h.lines.join('\n')).toContain('unknown option --principal');
  });

  it('replays one failure from its token, and passes once the bug is fixed', async () => {
    const flags = ['--principals', 'principals.json', '--fixtures', 'fixtures.json'];
    const found = harness(files, notesApp({ leaky: true }));
    expect(await runFuzzCli(['./app.mjs', ...flags, '--shrink-runs', '10'], found.deps)).toBe(1);
    const token = /--replay (tf1_\S+)/.exec(found.lines.join('\n'))?.[1] ?? '';
    const again = harness(files, notesApp({ leaky: true }));
    expect(await runFuzzCli(['./app.mjs', ...flags, '--replay', token], again.deps)).toBe(1);
    expect(again.lines.at(-1)).toMatch(/^1 cases on 1 routes/m);
    const fixed = harness(files);
    expect(await runFuzzCli(['./app.mjs', ...flags, '--replay', token], fixed.deps)).toBe(0);

    const cut = harness(files);
    expect(await runFuzzCli(['./app.mjs', ...flags, '--replay', token.slice(0, -8)], cut.deps)).toBe(3);
    expect(cut.lines.join('\n')).toContain('invalid replay token');
  });

  it('ships a bin that runs the built CLI', () => {
    const source = readFileSync(new URL('../../bin/tupik-fuzz.mjs', import.meta.url), 'utf8');
    expect(source).toContain("import { runFuzzCli } from '../dist/cli.mjs'");
  });
});

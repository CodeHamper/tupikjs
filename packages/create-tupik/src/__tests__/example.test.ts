import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseArgs, run } from '../cli.js';
import type { CliIO } from '../cli.js';
import { EXAMPLES, isExample, renderExample, TUPIK_RANGE } from '../templates.js';
import type { ExampleName } from '../templates.js';

function capture(cwd: string, answers: readonly string[] = []): { io: CliIO; out: () => string; err: () => string } {
  let out = '';
  let err = '';
  const input = new PassThrough();
  input.end(answers.length > 0 ? answers.join('\n') + '\n' : '');
  return {
    io: {
      cwd,
      input,
      stdout: { write: (chunk: string) => { out += chunk; return true; } },
      stderr: { write: (chunk: string) => { err += chunk; return true; } },
    },
    out: () => out,
    err: () => err,
  };
}

let cwd = '';

beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'create-tupik-example-'));
});

afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

describe('--example parsing', () => {
  it('reads --example in both forms', () => {
    expect(parseArgs(['app', '--example', 'realtime'])).toMatchObject({ dir: 'app', example: 'realtime' });
    expect(parseArgs(['--example=minimal', 'x'])).toMatchObject({ dir: 'x', example: 'minimal' });
  });

  it('rejects a missing --example value', () => {
    expect(() => parseArgs(['app', '--example'])).toThrow(/requires a value/);
  });

  it('knows exactly the four Node examples of this round', () => {
    expect(EXAMPLES).toEqual(['minimal', 'webhooks', 'realtime', 'mcp-server']);
    expect(isExample('realtime')).toBe(true);
    expect(isExample('saas-workers-d1')).toBe(false);
  });
});

describe('create-tupik --example', () => {
  it('generates --example realtime with tests, a check script and no workspace: ranges', async () => {
    const c = capture(cwd);
    expect(await run(['chat', '--example', 'realtime'], c.io)).toBe(0);
    const dir = join(cwd, 'chat');
    const files = await readdir(dir);
    expect(files).toContain('package.json');
    expect(files).toContain('contract');
    const pkgText = await readFile(join(dir, 'package.json'), 'utf8');
    expect(pkgText).not.toContain('workspace:');
    const pkg = JSON.parse(pkgText) as { scripts: Record<string, string>; dependencies: Record<string, string> };
    expect(pkg.scripts['check']).toBeTruthy();
    expect(pkg.scripts['check']).toContain('contract check');
    expect(Object.values(pkg.dependencies).every((range) => !range.startsWith('workspace:'))).toBe(true);
    const src = await readdir(join(dir, 'src'));
    expect(src).toContain('app.ts');
    const tests = await readdir(join(dir, 'test'));
    expect(tests.length).toBeGreaterThan(0);
    expect(tests.some((name) => name.endsWith('.test.ts'))).toBe(true);
    const baseline = JSON.parse(await readFile(join(dir, 'contract', 'baseline.json'), 'utf8')) as { routes: unknown[] };
    expect(baseline.routes.length).toBeGreaterThan(0);
    expect(c.out()).toContain('realtime');
  });

  it.each(EXAMPLES)('generates --example %s on published ranges with the contract in check', async (example: ExampleName) => {
    const files = renderExample(example, 'demo-app');
    expect(files['src/app.ts']).toBeTruthy();
    expect(files['contract/baseline.json']).toBeTruthy();
    expect(Object.keys(files).some((path) => path.startsWith('test/') && path.endsWith('.test.ts'))).toBe(true);
    const pkgText = files['package.json'] ?? '';
    expect(pkgText).not.toContain('workspace:');
    const pkg = JSON.parse(pkgText) as {
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    expect(pkg.scripts['check']).toContain('contract check');
    expect(pkg.scripts['check']).toContain('--baseline contract/baseline.json');
    for (const [name, range] of [...Object.entries(pkg.dependencies), ...Object.entries(pkg.devDependencies)]) {
      if (name.startsWith('@tupik/')) expect(range, name).toBe(TUPIK_RANGE);
      else expect(range, name).not.toMatch(/^workspace:/);
    }
    // Node only this round: the adapter and the tsconfig types are Node's.
    expect(pkg.dependencies['@tupik/node']).toBe(TUPIK_RANGE);
    const tsconfig = JSON.parse(files['tsconfig.json'] ?? '{}') as { compilerOptions: { types: string[] } };
    expect(tsconfig.compilerOptions.types).toEqual(['node']);
  });

  it.each(EXAMPLES)('--example %s builds its schemas with @tupik/schema/builders', (example: ExampleName) => {
    const files = renderExample(example, 'demo-app');
    const pkg = JSON.parse(files['package.json'] ?? '{}') as { dependencies: Record<string, string> };
    // @tupik/schema is in the fixed group with @tupik/core: the schema builders ship with it, not with zod.
    expect(pkg.dependencies['@tupik/schema']).toBe(TUPIK_RANGE);
    expect(files['src/app.ts']).toContain("import * as s from '@tupik/schema/builders';");
    // realtime trims the message text, which the builders (they never transform) cannot do: zod stays for it.
    const usesZod = example === 'realtime';
    expect(pkg.dependencies['zod'] !== undefined).toBe(usesZod);
    expect((files['src/app.ts'] ?? '').includes("from 'zod'")).toBe(usesZod);
  });

  it('accepts --example together with --template node (orthogonal, same runtime)', async () => {
    const c = capture(cwd);
    expect(await run(['m', '--example', 'minimal', '--template', 'node'], c.io)).toBe(0);
    expect(await readFile(join(cwd, 'm', 'src', 'app.ts'), 'utf8')).toContain('createApp');
  });

  it('refuses --example with a non-Node template', async () => {
    const c = capture(cwd);
    expect(await run(['w', '--example', 'minimal', '--template', 'workers'], c.io)).toBe(1);
    expect(c.err()).toContain('--example');
    await expect(readdir(join(cwd, 'w'))).rejects.toThrow();
  });

  it('fails with exit code 1 on an unknown example', async () => {
    const c = capture(cwd);
    expect(await run(['x', '--example', 'saas-workers-d1'], c.io)).toBe(1);
    expect(c.err()).toContain('Invalid example');
    await expect(readdir(join(cwd, 'x'))).rejects.toThrow();
  });

  it.each(EXAMPLES)('%s embedded sources match examples/%s (no silent drift)', async (example: ExampleName) => {
    // The published CLI embeds the example sources as strings; this pins them to the
    // repository examples so a change there fails here until templates.ts is refreshed.
    // Bidirectional: a source added on disk but never embedded must fail here too,
    // not only an edited or missing embedded file.
    const monorepo = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../');
    const exampleDir = join(monorepo, 'examples', example);
    const files = renderExample(example, 'demo-app');
    const embedded = Object.keys(files).filter(
      (path) => path.startsWith('src/') || path.startsWith('test/') || path === 'contract/baseline.json',
    );
    for (const [path, contents] of Object.entries(files)) {
      if (!embedded.includes(path)) continue;
      expect(contents, path).toBe(await readFile(join(exampleDir, path), 'utf8'));
    }
    const walk = async (dir: string): Promise<string[]> => {
      const found: string[] = [];
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) found.push(...(await walk(full)));
        else if (entry.isFile()) found.push(full.slice(exampleDir.length + 1).split(sep).join('/'));
      }
      return found;
    };
    const onDisk = [...(await walk(join(exampleDir, 'src'))), ...(await walk(join(exampleDir, 'test')))];
    expect([...onDisk].sort(), `${example}: files on disk but not embedded (or vice versa)`).toEqual(
      embedded.filter((path) => path !== 'contract/baseline.json').sort(),
    );
  });

  it('shows --example in --help with every example name', async () => {
    const c = capture(cwd);
    expect(await run(['--help'], c.io)).toBe(0);
    expect(c.out()).toContain('--example');
    for (const name of EXAMPLES) expect(c.out()).toContain(name);
  });
});

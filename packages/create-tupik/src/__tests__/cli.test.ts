import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseArgs, run, TEMPLATES, VERSION } from '../cli.js';
import { renderTemplate, TUPIK_RANGE } from '../templates.js';
import type { CliIO } from '../cli.js';

interface Captured {
  io: CliIO;
  out: () => string;
  err: () => string;
}

function capture(cwd: string, answers: readonly string[] = []): Captured {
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

async function readJson(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path, 'utf8')) as Record<string, unknown>;
}

let cwd = '';

beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'create-tupik-'));
});

afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

describe('parseArgs', () => {
  it('reads positional dir and every flag form', () => {
    expect(parseArgs(['app', '-t', 'bun', '--force'])).toEqual({ dir: 'app', template: 'bun', force: true, help: false, version: false });
    expect(parseArgs(['--template=workers', 'x'])).toMatchObject({ dir: 'x', template: 'workers' });
    expect(parseArgs(['-h'])).toMatchObject({ help: true });
    expect(parseArgs(['--version'])).toMatchObject({ version: true });
  });

  it('ignores a literal `--`, which pnpm and bun pass on to the CLI', () => {
    const direct = parseArgs(['site', '--template', 'pages', '--theme', 'docs']);
    expect(parseArgs(['site', '--', '--template', 'pages', '--theme', 'docs'])).toEqual(direct);
    expect(parseArgs(['--', 'site', '--template', 'pages', '--theme', 'docs'])).toEqual(direct);
    expect(parseArgs(['--'])).toEqual(parseArgs([]));
    // It is never the value of a flag, and what follows it is still checked.
    expect(() => parseArgs(['--template', '--', 'pages'])).toThrow(/requires a value/);
    expect(() => parseArgs(['--', '--nope'])).toThrow(/Unknown option: --nope/);
  });

  it('rejects unknown flags and missing flag values', () => {
    expect(() => parseArgs(['--nope'])).toThrow(/Unknown option/);
    expect(() => parseArgs(['--template'])).toThrow(/requires a value/);
  });
});

describe('create-tupik', () => {
  it('--help prints usage with every template', async () => {
    const c = capture(cwd);
    expect(await run(['--help'], c.io)).toBe(0);
    expect(c.out()).toContain('Usage: create-tupik');
    for (const name of TEMPLATES) expect(c.out()).toContain(name);
  });

  it('--version prints the package version', async () => {
    const c = capture(cwd);
    expect(await run(['-v'], c.io)).toBe(0);
    expect(c.out().trim()).toBe(VERSION);
  });

  it('scaffolds the node template', async () => {
    const c = capture(cwd);
    expect(await run(['my-api', '--template', 'node'], c.io)).toBe(0);
    const dir = join(cwd, 'my-api');
    expect((await readdir(dir)).sort()).toEqual(['.claude', '.gitignore', 'AGENTS.md', 'README.md', 'contract', 'llms.txt', 'package.json', 'src', 'tsconfig.json']);
    const pkg = await readJson(join(dir, 'package.json'));
    expect(pkg).toMatchObject({ name: 'my-api', type: 'module', private: true });
    expect(pkg['dependencies']).toEqual({ '@tupik/core': '^' + VERSION, '@tupik/node': '^' + VERSION });
    const app = await readFile(join(dir, 'src/app.ts'), 'utf8');
    expect(app).toContain('createApp');
    expect(app).toContain('createModule');
    const index = await readFile(join(dir, 'src/index.ts'), 'utf8');
    expect(index).toContain("import { app } from './app.js'");
    expect(index).toContain("from '@tupik/node'");
    expect(index).toContain('serve(');
    await readJson(join(dir, 'tsconfig.json'));
    expect(c.out()).toContain('my-api');
  });

  it('scaffolds the bun template', async () => {
    const c = capture(cwd);
    expect(await run(['b', '-t', 'bun'], c.io)).toBe(0);
    const dir = join(cwd, 'b');
    const pkg = await readJson(join(dir, 'package.json'));
    expect(pkg['dependencies']).toEqual({ '@tupik/core': '^' + VERSION, '@tupik/bun': '^' + VERSION });
    const app = await readFile(join(dir, 'src/app.ts'), 'utf8');
    expect(app).toMatch(/createApp[\s\S]*createModule|createModule[\s\S]*createApp/);
    expect(await readFile(join(dir, 'src/index.ts'), 'utf8')).toContain('serveBun(');
    expect(await readFile(join(dir, 'README.md'), 'utf8')).toContain('bun run src/index.ts');
  });

  it('scaffolds the workers template with wrangler.jsonc', async () => {
    const c = capture(cwd);
    expect(await run(['w', '--template=workers'], c.io)).toBe(0);
    const dir = join(cwd, 'w');
    expect((await readdir(dir)).sort()).toEqual(['.claude', '.gitignore', 'AGENTS.md', 'README.md', 'contract', 'llms.txt', 'package.json', 'src', 'tsconfig.json', 'wrangler.jsonc']);
    const pkg = await readJson(join(dir, 'package.json'));
    expect(pkg['dependencies']).toEqual({ '@tupik/core': '^' + VERSION, '@tupik/edge': '^' + VERSION });
    expect(await readFile(join(dir, 'src/index.ts'), 'utf8')).toContain('createEdgeWorker(');
    const wrangler = await readFile(join(dir, 'wrangler.jsonc'), 'utf8');
    expect(wrangler).toMatch(/"compatibility_date": "\d{4}-\d{2}-\d{2}"/);
    expect(wrangler).toContain('"main": "src/index.ts"');
  });

  it('fails with exit code 1 on an invalid template', async () => {
    const c = capture(cwd);
    expect(await run(['x', '-t', 'deno'], c.io)).toBe(1);
    expect(c.err()).toContain('Invalid template');
    await expect(readdir(join(cwd, 'x'))).rejects.toThrow();
  });

  it('fails with exit code 1 on an unknown option', async () => {
    const c = capture(cwd);
    expect(await run(['--wat'], c.io)).toBe(1);
    expect(c.err()).toContain('Unknown option');
  });

  it('scaffolds the template given after a literal `--`', async () => {
    const c = capture(cwd);
    expect(await run(['site', '--', '--template', 'pages', '--theme', 'docs'], c.io)).toBe(0);
    expect(c.err()).toBe('');
    expect(await readdir(join(cwd, 'site'))).toContain('vite.config.ts');
  });

  it('refuses a non-empty directory without --force', async () => {
    const dir = join(cwd, 'busy');
    await mkdir(dir);
    await writeFile(join(dir, 'keep.txt'), 'x');
    const c = capture(cwd);
    expect(await run(['busy', '-t', 'node'], c.io)).toBe(1);
    expect(c.err()).toContain('--force');
    expect(await readdir(dir)).toEqual(['keep.txt']);
  });

  it('writes into a non-empty directory with --force', async () => {
    const dir = join(cwd, 'busy');
    await mkdir(dir);
    await writeFile(join(dir, 'keep.txt'), 'x');
    const c = capture(cwd);
    expect(await run(['busy', '-t', 'node', '--force'], c.io)).toBe(0);
    expect(await readdir(dir)).toContain('package.json');
  });

  it('accepts an existing empty directory', async () => {
    await mkdir(join(cwd, 'empty'));
    const c = capture(cwd);
    expect(await run(['empty', '-t', 'node'], c.io)).toBe(0);
  });

  it('prompts for missing name and template in interactive mode', async () => {
    const c = capture(cwd, ['asked', 'bun']);
    expect(await run([], c.io)).toBe(0);
    expect(c.out()).toContain('Project name');
    expect(c.out()).toContain('Template');
    const pkg = await readJson(join(cwd, 'asked', 'package.json'));
    expect(pkg['dependencies']).toHaveProperty('@tupik/bun');
  });

  it('uses defaults when interactive answers are empty', async () => {
    const c = capture(cwd, ['', '']);
    expect(await run([], c.io)).toBe(0);
    const pkg = await readJson(join(cwd, 'tupik-app', 'package.json'));
    expect(pkg['dependencies']).toHaveProperty('@tupik/node');
  });

  it('derives a valid npm name from the directory basename', async () => {
    const c = capture(cwd);
    expect(await run(['nested/My App', '-t', 'node'], c.io)).toBe(0);
    const pkg = await readJson(join(cwd, 'nested', 'My App', 'package.json'));
    expect(pkg['name']).toBe('my-app');
  });
});

describe('package metadata', () => {
  it('VERSION matches package.json', async () => {
    const pkg = await readJson(new URL('../../package.json', import.meta.url).pathname);
    expect(pkg['version']).toBe(VERSION);
  });

  it('TUPIK_RANGE is the caret of VERSION', () => {
    expect(TUPIK_RANGE).toBe(`^${VERSION}`);
  });

  it.each(TEMPLATES)('%s template depends on the released @tupik/* version', async (template) => {
    // Lockstep release: scaffolded projects must resolve the versions published with this CLI.
    // In 0.x a caret range does not cross a minor, so a stale range installs the wrong release.
    const files = renderTemplate(template, 'app');
    const generated = JSON.parse(files['package.json'] ?? '{}') as { dependencies: Record<string, string> };
    const generatedDev = JSON.parse(files['package.json'] ?? '{}') as { devDependencies: Record<string, string> };
    const deps = [
      ...Object.entries(generated.dependencies),
      ...Object.entries(generatedDev.devDependencies).filter(([name]) => name.startsWith('@tupik/')),
    ];
    expect(deps).toHaveLength(4);
    for (const [name, range] of deps) {
      const dir = name.replace('@tupik/', '');
      const pkg = await readJson(new URL('../../../' + dir + '/package.json', import.meta.url).pathname);
      expect(pkg['name']).toBe(name);
      expect(range).toBe('^' + String(pkg['version']));
    }
  });
});

describe('agent files and secure defaults', () => {
  it.each(TEMPLATES)('%s template declares access on every route and keeps the app importable', (template) => {
    const files = renderTemplate(template, 'app');
    const app = files['src/app.ts'] ?? '';
    const routes = app.match(/\.(get|post|put|patch|delete)\(/g) ?? [];
    const accesses = app.match(/access: '/g) ?? [];
    expect(routes.length).toBeGreaterThan(1);
    expect(accesses.length).toBe(routes.length);
    expect(app).toContain("access: 'authenticated'");
    expect(app).toContain('authenticate:');
    expect(app).toContain('export const app');
    expect(app).not.toMatch(/@tupik\/(node|bun|edge)/);
  });

  it.each(TEMPLATES)('%s template ships AGENTS.md, llms.txt, the skill and the audit scripts', (template) => {
    const files = renderTemplate(template, 'demo');
    const agents = files['AGENTS.md'] ?? '';
    expect(agents).toContain('# AGENTS.md');
    expect(agents).toMatch(/access: 'public'/);
    expect(agents).toContain('npm run audit');
    expect(files['llms.txt']).toMatch(/^# demo\n\n> /);
    expect(files['.claude/skills/tupik/SKILL.md']).toMatch(/^---\nname: tupik\ndescription: /);
    const pkg = JSON.parse(files['package.json'] ?? '{}') as { scripts: Record<string, string>; devDependencies: Record<string, string> };
    expect(pkg.scripts['audit']).toContain('audit src/app.ts');
    expect(pkg.scripts['data-map']).toContain('data-map src/app.ts');
    expect(pkg.devDependencies['@tupik/openapi']).toBe(TUPIK_RANGE);
    expect(pkg.devDependencies['@tupik/testing']).toBe(TUPIK_RANGE);
  });
});

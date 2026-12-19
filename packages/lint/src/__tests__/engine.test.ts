import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lintFiles, lintSource, loadConfig, parseConfig, runLintCli } from '../index.js';
import { RULES } from '../rules/index.js';

const LEAKY = `import { createModule } from '@tupik/core';
export const users = createModule('/users').get('/:id', {
  handler: async (ctx) => {
    console.log(ctx.body);
    return ctx.deps.db.select().from(users).where(eq(users.id, ctx.params.id));
  },
});
const jwtSecret = 'q8Zr2LmX9vKp4TnW7sYb';
`;

describe('lintSource', () => {
  it('reports every rule with 1-based positions, sorted', () => {
    const diagnostics = lintSource(LEAKY, { filename: 'users.ts' });
    expect(diagnostics.map((d) => [d.ruleId, d.severity, d.line])).toEqual([
      ['tupik/no-log-request-data', 'warn', 4],
      ['tupik/no-unscoped-lookup', 'warn', 5],
      ['tupik/no-raw-row-response', 'warn', 5],
      ['tupik/no-hardcoded-secret', 'error', 8],
    ]);
    const secret = diagnostics.at(-1);
    expect(secret).toMatchObject({ file: 'users.ts', column: 19, endLine: 8, endColumn: 41 });
  });

  it('applies severities from the config', () => {
    const diagnostics = lintSource(LEAKY, {
      config: { rules: { 'tupik/no-hardcoded-secret': 'off', 'tupik/no-unscoped-lookup': 'error' } },
    });
    expect(diagnostics.map((d) => `${d.ruleId}:${d.severity}`)).toEqual([
      'tupik/no-log-request-data:warn',
      'tupik/no-unscoped-lookup:error',
      'tupik/no-raw-row-response:warn',
    ]);
  });

  it('turns the new rules off or sets their severity from the config', () => {
    const source = `import helper from './helper';\n@Dec class Service {}\nconst url = process.env.URL;\nexport const r = createModule('/r').get('/:id', { handler: async () => process.env.X });`;
    const config = parseConfig(
      { rules: { 'tupik/relative-import-extension': 'off', 'tupik/no-decorators': 'error', 'tupik/no-process-env-in-handler': 'off' } },
      'x',
    );
    expect(lintSource(source, { config }).map((d) => `${d.ruleId}:${d.severity}`)).toEqual(['tupik/no-decorators:error']);
    expect(lintSource(source).map((d) => d.ruleId)).toEqual([
      'tupik/relative-import-extension',
      'tupik/no-decorators',
      'tupik/no-process-env-in-handler',
    ]);
  });

  it('turns parse errors into diagnostics', () => {
    const [error] = lintSource('const = ;', { filename: 'bad.ts' });
    expect(error).toMatchObject({ ruleId: 'tupik/parse-error', severity: 'error', line: 1 });
  });
});

describe('config', () => {
  it('rejects unknown rules and severities', () => {
    expect(() => parseConfig({ rules: { 'tupik/nope': 'warn' } }, 'x')).toThrow(/unknown rule/);
    expect(() => parseConfig({ rules: { 'tupik/no-raw-row-response': 'loud' } }, 'x')).toThrow(/off, warn, error/);
    expect(() => parseConfig({ ignore: 'dist' }, 'x')).toThrow(/ignore/);
  });
});

describe('files and CLI', () => {
  let dir = '';
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'tupik-lint-'));
    await mkdir(join(dir, 'src', 'nested'), { recursive: true });
    await mkdir(join(dir, 'node_modules', 'dep'), { recursive: true });
    await writeFile(join(dir, 'src', 'users.ts'), LEAKY);
    await writeFile(join(dir, 'src', 'nested', 'clean.mjs'), 'export const ok = 1;\n');
    await writeFile(join(dir, 'src', 'types.d.ts'), LEAKY);
    await writeFile(join(dir, 'node_modules', 'dep', 'index.js'), LEAKY);
  });
  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('lints a directory, skipping node_modules and declarations', async () => {
    const result = await lintFiles(['src'], { cwd: dir });
    expect(result.fileCount).toBe(2);
    expect(result.errorCount).toBe(1);
    expect(result.warningCount).toBe(3);
    expect(new Set(result.diagnostics.map((d) => d.file))).toEqual(new Set(['src/users.ts']));
  });

  it('reads tupik-lint.config.json, then package.json#tupikLint', async () => {
    await writeFile(join(dir, 'package.json'), JSON.stringify({ tupikLint: { rules: { 'tupik/no-log-request-data': 'off' } } }));
    expect(await loadConfig(dir)).toEqual({ rules: { 'tupik/no-log-request-data': 'off' } });
    await writeFile(join(dir, 'tupik-lint.config.json'), JSON.stringify({ ignore: ['src/users.ts'] }));
    expect((await lintFiles(['src'], { cwd: dir })).fileCount).toBe(1);
    await rm(join(dir, 'tupik-lint.config.json'));
    await rm(join(dir, 'package.json'));
  });

  it('exits 1 on errors and prints text', async () => {
    let out = '';
    const code = await runLintCli(['src/**/*.ts'], { cwd: dir, stdout: (text) => (out += text) });
    expect(code).toBe(1);
    expect(out).toContain('src/users.ts:8:19  error  Hardcoded secret in "jwtSecret"');
    expect(out).toContain('4 problem(s) (1 error(s), 3 warning(s)) in 1 file(s)');
  });

  it('writes JSON and exits 0 when only warnings remain', async () => {
    let out = '';
    const code = await runLintCli(['src', '--format=json'], { cwd: dir, stdout: (text) => (out += text), stderr: () => undefined });
    expect(code).toBe(1);
    expect(JSON.parse(out)).toMatchObject({ errorCount: 1, warningCount: 3, fileCount: 2 });
    await writeFile(join(dir, 'tupik-lint.config.json'), JSON.stringify({ rules: { 'tupik/no-hardcoded-secret': 'warn' } }));
    expect(await runLintCli(['src'], { cwd: dir, stdout: () => undefined })).toBe(0);
    await rm(join(dir, 'tupik-lint.config.json'));
  });

  it('writes a relative --output under the cwd option, not the process cwd', async () => {
    await runLintCli(['src', '--format', 'json', '--output', 'relative-report.json'], { cwd: dir, stdout: () => undefined });
    expect(JSON.parse(await readFile(join(dir, 'relative-report.json'), 'utf8'))).toBeDefined();
  });

  it('writes SARIF 2.1.0 for GitHub code scanning', async () => {
    const output = join(dir, 'report.sarif');
    await runLintCli(['src', '--format', 'sarif', '--output', output], { cwd: dir });
    const sarif = JSON.parse(await readFile(output, 'utf8')) as {
      version: string;
      runs: Array<{ tool: { driver: { rules: Array<{ id: string }> } }; results: Array<{ ruleId: string; level: string; locations: unknown[] }> }>;
    };
    expect(sarif.version).toBe('2.1.0');
    const [run] = sarif.runs;
    expect(run?.tool.driver.rules.map((r) => r.id)).toEqual(RULES.map((rule) => rule.id));
    expect(run?.results.find((r) => r.ruleId === 'tupik/no-hardcoded-secret')).toMatchObject({
      level: 'error',
      locations: [{ physicalLocation: { artifactLocation: { uri: 'src/users.ts' }, region: { startLine: 8, startColumn: 19 } } }],
    });
  });

  it('exits 2 on bad usage or config', async () => {
    const quiet = { cwd: dir, stdout: () => undefined, stderr: () => undefined };
    expect(await runLintCli(['--format', 'xml'], quiet)).toBe(2);
    expect(await runLintCli(['--nope'], quiet)).toBe(2);
    await writeFile(join(dir, 'bad.json'), JSON.stringify({ rules: { 'tupik/x': 'warn' } }));
    expect(await runLintCli(['src', '--config', 'bad.json'], quiet)).toBe(2);
    let help = '';
    expect(await runLintCli(['--help'], { stdout: (text) => (help += text) })).toBe(0);
    expect(help).toContain('tupik/no-unscoped-lookup');
    const width = Math.max(...RULES.map((rule) => rule.id.length)) + 2;
    for (const rule of RULES) expect(help).toContain(`  ${rule.id.padEnd(width)} ${rule.defaultSeverity.padEnd(5)}  ${rule.description}`);
    expect(help).toContain('tupik/relative-import-extension');
    expect(help).toContain('tupik/no-decorators');
    expect(help).toContain('tupik/no-process-env-in-handler');
  });
});

describe('presets, categories and suppression comments', () => {
  const MIXED = `import helper from './helper';
export const run = (code: string) => eval(code);
const token = Math.random().toString(36);
`;

  it('gives every rule a category, and a weakness id to the security rules', () => {
    expect(new Set(RULES.map((rule) => rule.id)).size).toBe(RULES.length);
    for (const rule of RULES) {
      expect(['security', 'convention']).toContain(rule.category);
      if (rule.category === 'security') expect(rule.cwe).toMatch(/^CWE-\d+$/);
      expect(rule.description.length).toBeGreaterThan(20);
    }
    expect(RULES.filter((rule) => rule.category === 'convention').map((rule) => rule.id)).toEqual([
      'tupik/relative-import-extension',
      'tupik/no-decorators',
      'tupik/no-process-env-in-handler',
    ]);
  });

  it('runs every rule at its default severity without a preset', () => {
    expect(lintSource(MIXED).map((d) => `${d.ruleId}:${d.severity}`)).toEqual([
      'tupik/relative-import-extension:warn',
      'tupik/no-dynamic-code:error',
      'tupik/no-insecure-random:warn',
    ]);
    expect(lintSource(MIXED, { config: { preset: 'recommended' } })).toEqual(lintSource(MIXED));
  });

  it('runs only the security rules with the security preset', () => {
    expect(lintSource(MIXED, { config: { preset: 'security' } }).map((d) => `${d.ruleId}:${d.severity}`)).toEqual([
      'tupik/no-dynamic-code:error',
      'tupik/no-insecure-random:warn',
    ]);
  });

  it('raises the security rules to error with the strict preset, and lets rules override it', () => {
    expect(lintSource(MIXED, { config: { preset: 'strict' } }).map((d) => `${d.ruleId}:${d.severity}`)).toEqual([
      'tupik/relative-import-extension:warn',
      'tupik/no-dynamic-code:error',
      'tupik/no-insecure-random:error',
    ]);
    const config = parseConfig({ preset: 'strict', rules: { 'tupik/no-insecure-random': 'off', 'tupik/relative-import-extension': 'error' } }, 'x');
    expect(lintSource(MIXED, { config }).map((d) => `${d.ruleId}:${d.severity}`)).toEqual([
      'tupik/relative-import-extension:error',
      'tupik/no-dynamic-code:error',
    ]);
    expect(() => parseConfig({ preset: 'paranoid' }, 'x')).toThrow(/recommended, security, strict/);
  });

  it('silences the next line, the same line or the file with a comment', () => {
    const ids = (source: string): string[] => lintSource(source).map((d) => d.ruleId);
    expect(ids(`// tupik-lint-disable-next-line tupik/no-dynamic-code -- trusted build script\neval(code);\neval(other);`)).toEqual(['tupik/no-dynamic-code']);
    expect(ids(`eval(code); // tupik-lint-disable-line`)).toEqual([]);
    expect(ids(`/* tupik-lint-disable-next-line tupik/no-ssrf, tupik/no-dynamic-code */\neval(code);`)).toEqual([]);
    // Another rule's id does not silence this one.
    expect(ids(`// tupik-lint-disable-next-line tupik/no-ssrf\neval(code);`)).toEqual(['tupik/no-dynamic-code']);
    expect(ids(`/* tupik-lint-disable tupik/no-dynamic-code */\neval(a);\nconst token = Math.random();`)).toEqual(['tupik/no-insecure-random']);
    expect(ids(`// tupik-lint-disable\neval(a);\nconst token = Math.random();`)).toEqual([]);
    // A word that only starts like the directive is a plain comment.
    expect(ids(`// tupik-lint-disabled\neval(a);`)).toEqual(['tupik/no-dynamic-code']);
  });

  it('accepts --preset on the CLI and rejects unknown names', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'tupik-lint-preset-'));
    await writeFile(join(dir, 'a.ts'), MIXED);
    let out = '';
    let err = '';
    expect(await runLintCli(['a.ts', '--preset', 'security', '--format=json'], { cwd: dir, stdout: (text) => (out += text) })).toBe(1);
    expect((JSON.parse(out) as { diagnostics: Array<{ ruleId: string }> }).diagnostics.map((d) => d.ruleId)).toEqual(['tupik/no-dynamic-code', 'tupik/no-insecure-random']);
    out = '';
    await writeFile(join(dir, 'tupik-lint.config.json'), JSON.stringify({ preset: 'security', rules: { 'tupik/no-dynamic-code': 'warn' } }));
    expect(await runLintCli(['a.ts', '--preset=strict'], { cwd: dir, stdout: (text) => (out += text) })).toBe(1);
    expect(out).toContain('warning  `eval`');
    expect(out).toContain('error  `Math.random()`');
    expect(await runLintCli(['a.ts', '--preset', 'nope'], { cwd: dir, stderr: (text) => (err += text) })).toBe(2);
    expect(err).toContain('unknown preset "nope"');
    await rm(dir, { recursive: true, force: true });
  });

  it('lists the rules by category in --help', async () => {
    let out = '';
    await runLintCli(['--help'], { stdout: (text) => (out += text) });
    expect(out).toMatch(/Security rules:\n {2}tupik\/no-unscoped-lookup/);
    expect(out).toMatch(/Convention rules:\n {2}tupik\/relative-import-extension/);
    expect(out).toContain('--preset <name>');
    for (const rule of RULES) expect(out).toContain(rule.id);
  });

  it('tags SARIF rules with the category and the weakness id', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'tupik-lint-sarif-'));
    await writeFile(join(dir, 'a.ts'), MIXED);
    let out = '';
    await runLintCli(['a.ts', '--format', 'sarif'], { cwd: dir, stdout: (text) => (out += text) });
    const sarif = JSON.parse(out) as { runs: Array<{ tool: { driver: { rules: Array<{ id: string; properties: { category: string; tags: string[] } }> } }; results: unknown[] }> };
    const rules = sarif.runs[0]?.tool.driver.rules ?? [];
    expect(rules).toHaveLength(RULES.length);
    expect(rules.find((rule) => rule.id === 'tupik/no-unescaped-html')?.properties).toEqual({ category: 'security', tags: ['security', 'external/cwe/cwe-079'] });
    expect(rules.find((rule) => rule.id === 'tupik/no-decorators')?.properties).toEqual({ category: 'convention', tags: ['convention'] });
    expect(sarif.runs[0]?.results).toHaveLength(3);
    await rm(dir, { recursive: true, force: true });
  });
});

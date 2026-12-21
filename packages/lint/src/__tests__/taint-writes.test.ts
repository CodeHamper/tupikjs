import { describe, expect, it } from 'vitest';
import { lintSource } from '../lint.js';
import type { Diagnostic, Preset } from '../types.js';

/** Diagnostics of the rules named by `ruleIds` under one preset (`undefined`: the default severities). */
function run(source: string, preset?: Preset): Diagnostic[] {
  return lintSource(source, { filename: 'routes.ts', ...(preset ? { config: { preset } } : {}) });
}

const SQL = 'tupik/no-sql-injection';
const SHELL = 'tupik/no-command-injection';
const PRESETS: ReadonlyArray<Preset | undefined> = [undefined, 'strict'];

/** The four routes of the reported repro: each must be a finding under every preset. */
const SQL_ROUTES: ReadonlyArray<readonly [string, string]> = [
  ['direct concatenation', `export function f(db, ctx) { return db.query('SELECT * FROM t WHERE id = ' + ctx.query.x); }`],
  ['+= with request input', `export function f(db, ctx) { let sql = 'SELECT * FROM t WHERE 1=1'; sql += ctx.query.x; return db.query(sql); }`],
  ['const string concatenated with request input', `export function f(db, ctx) { const sql = 'SELECT * FROM t WHERE id = '; return db.query(sql + ctx.query.x); }`],
  ['reassigned binding', `export function f(db, ctx) { let sql = 'SELECT 1'; sql = 'SELECT * FROM t WHERE id = ' + ctx.query.x; return db.query(sql); }`],
];

describe('request data reaching SQL through bindings', () => {
  it.each(PRESETS.flatMap((preset) => SQL_ROUTES.map(([name, source]) => [name, preset, source] as const)))('flags %s (preset %s)', (_name, preset, source) => {
    expect(run(source, preset).filter((d) => d.ruleId === SQL)).toHaveLength(1);
  });

  const SAFE_SQL: ReadonlyArray<readonly [string, string]> = [
    ['a constant concatenated with a constant', `export function f(db) { const cols = 'id, name'; return db.query('SELECT ' + cols + ' FROM t'); }`],
    ['a constant reassigned with a constant', `export function f(db) { let sql = 'SELECT 1'; sql = 'SELECT 2'; return db.query(sql); }`],
    ['a constant extended with +=', `export function f(db) { let sql = 'SELECT * FROM t'; sql += ' LIMIT 10'; return db.query(sql); }`],
    ['a constant table name in a template', `export function f(db) { const table = 'docs'; return db.query(\`SELECT id FROM \${table} WHERE id = ?\`, [1]); }`],
  ];
  it.each(PRESETS.flatMap((preset) => SAFE_SQL.map(([name, source]) => [name, preset, source] as const)))('does not flag %s (preset %s)', (_name, preset, source) => {
    expect(run(source, preset).filter((d) => d.ruleId === SQL)).toEqual([]);
  });
});

describe('request data reaching a shell through bindings', () => {
  const IMPORT = `import { exec } from 'node:child_process';\n`;
  const SHELL_ROUTES: ReadonlyArray<readonly [string, string]> = [
    ['reassigned from request data', IMPORT + `export function f(ctx) { let cmd = 'ls'; cmd = ctx.query.dir; return exec(cmd); }`],
    ['+= with request data', IMPORT + `export function f(ctx) { let cmd = 'ls '; cmd += ctx.query.dir; return exec(cmd); }`],
    ['a const concatenated with request data', IMPORT + `export function f(ctx) { const base = 'ls '; return exec(base + ctx.query.dir); }`],
  ];
  it.each(PRESETS.flatMap((preset) => SHELL_ROUTES.map(([name, source]) => [name, preset, source] as const)))('flags %s (preset %s)', (_name, preset, source) => {
    expect(run(source, preset).filter((d) => d.ruleId === SHELL)).toHaveLength(1);
  });

  it.each(PRESETS)('does not flag a constant command reassigned with a constant (preset %s)', (preset) => {
    const source = IMPORT + `export function f() { let cmd = 'ls'; cmd = 'ls -la'; cmd += ' /tmp'; return exec(cmd); }`;
    expect(run(source, preset).filter((d) => d.ruleId === SHELL)).toEqual([]);
  });

  it('does not flag a constant concatenated with a constant', () => {
    const source = IMPORT + `export function f() { const dir = '/tmp'; return exec('ls ' + dir); }`;
    expect(run(source).filter((d) => d.ruleId === SHELL)).toEqual([]);
  });
});

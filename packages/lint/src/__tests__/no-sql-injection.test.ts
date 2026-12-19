import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-sql-injection';

describe('tupik/no-sql-injection', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['a route param in a template', route(`async (ctx) => ctx.deps.db.prepare(\`SELECT id FROM docs WHERE id = '\${ctx.params.id}'\`).first()`), /Request data interpolated/],
    ['concatenation with the query string', route(`async (ctx) => ctx.deps.pool.query('SELECT id FROM users WHERE name = "' + ctx.query.name + '"')`), /Request data interpolated/],
    ['a destructured body field', route(`async ({ body, deps }) => deps.db.execute(\`UPDATE users SET name = '\${body.name}' WHERE id = 1\`)`), /Request data/],
    ['a local copy of request data', route(`async (ctx) => { const order = ctx.query.sort; return ctx.deps.db.query(\`SELECT id FROM docs ORDER BY \${order}\`); }`), /Request data/],
    ['SQL kept in a const', route(`async (ctx) => { const sql = \`DELETE FROM docs WHERE id = \${ctx.params.id}\`; return ctx.deps.db.exec(sql); }`), /Request data/],
    ['a function argument in a repository', `export function findUser(db: Db, email: string) { return db.query(\`SELECT id FROM users WHERE email = '\${email}'\`); }`, /Value interpolated into SQL text/],
    ['the unsafe raw escape of a query builder', route(`async (ctx) => ctx.deps.db.select().from(docs).orderBy(sql.raw(ctx.query.sort))`), /runs as SQL/],
    ['an unsafe raw query method', route(`async (ctx) => ctx.deps.prisma.$queryRawUnsafe(\`SELECT id FROM users WHERE id = \${ctx.params.id}\`)`), /Request data/],
    ['a table name from the request', route(`async (ctx) => ctx.deps.db.prepare(\`SELECT id FROM \${ctx.params.table} WHERE id = ?\`).bind(1).all()`), /Request data/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['bound parameters', route(`async (ctx) => ctx.deps.db.prepare('SELECT id FROM docs WHERE id = ?').bind(ctx.params.id).first()`)],
    ['a parameter array', route(`async (ctx) => ctx.deps.pool.query('SELECT id FROM users WHERE id = $1', [ctx.params.id])`)],
    ['a sql tagged template', route(`async (ctx) => ctx.deps.db.execute(sql\`SELECT id FROM docs WHERE id = \${ctx.params.id}\`)`)],
    ['a constant table name', `const TABLE = 'docs'; export const all = (db: Db) => db.prepare(\`SELECT id FROM \${TABLE} WHERE active = 1\`).all();`],
    ['a const literal in the same file', `const table = 'docs'; export const all = (db: Db) => db.prepare(\`SELECT id FROM \${table}\`).all();`],
    ['a placeholder list', `export const many = (db: Db, ids: string[]) => db.prepare(\`SELECT id FROM docs WHERE id IN (\${ids.map(() => '?').join(',')})\`).bind(...ids).all();`],
    ['a number conversion', route(`async (ctx) => ctx.deps.db.query(\`SELECT id FROM docs LIMIT \${Number(ctx.query.limit)}\`)`)],
    ['a column checked against an allow-list', route(`async (ctx) => { const sort = ctx.query.sort; if (!COLUMNS.has(sort)) return ctx.status(400).json({}); return ctx.deps.db.query(\`SELECT id FROM docs ORDER BY \${sort}\`); }`)],
    ['a template that is not SQL', route(`async (ctx) => ctx.deps.search.query(\`title:\${ctx.query.q}\`)`)],
    ['a map lookup by key', route(`async (ctx) => ctx.deps.cache.get(\`doc:\${ctx.params.id}\`)`)],
    ['a table name held by the store', `export class Store { #table = 'sessions'; get(db: Db, key: string) { return db.prepare(\`SELECT record FROM \${this.#table} WHERE key = ?1\`).bind(key).first(); } }`],
    ['a table name passed to a helper', `export const purge = (db: Db, table: string, now: number) => db.prepare(\`DELETE FROM \${table} WHERE \${table}.expires_at <= ?1\`).bind(now).run();`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('accepts values the code fixed', () => {
    const fixed = [
      "export const many = (db: Db, n: number) => db.prepare(`SELECT id FROM docs WHERE id IN (${Array(n).fill('?').join(',')})`).all();",
      "export const many = (db: Db, ids: string[]) => db.query(`SELECT id FROM docs WHERE id IN (${ids.map((_, i) => `$${i + 1}`).join(',')})`, ids);",
      "export const active = (db: Db) => db.query(`SELECT id FROM docs WHERE kind = ${KINDS.ACTIVE} LIMIT ${PAGE.length}`);",
      "export const sorted = (db: Db, asc: boolean) => db.query(`SELECT id FROM docs ORDER BY created_at ${asc ? 'ASC' : 'DESC'}`);",
      "const columns = 'id, ' + 'title'; export const all = (db: Db) => db.query(`SELECT ${columns} FROM docs WHERE kind = 1`);",
      "const size = 20; export const page = (db: Db) => db.query(`SELECT id FROM docs WHERE kind = 1 LIMIT ${size}`);",
      "export const raw = (db: Db, order: SQL) => db.select().from(docs).orderBy(sql.raw(order));",
      "export const run = (db: Db, ...rest: [string]) => db.query(...rest);",
    ];
    for (const source of fixed) expect(findings(RULE, source), source).toHaveLength(0);
  });

  it('reports each interpolated value once, also through a const and a join that is not a placeholder list', () => {
    expect(findings(RULE, "export const f = (db: Db, a: string, b: string) => { const sql = `SELECT id FROM docs WHERE a = '${a}' AND b = '${b}'`; db.query(sql); db.query(sql); };")).toHaveLength(2);
    expect(findings(RULE, "export const f = (db: Db, ids: string[]) => db.query(`SELECT id FROM docs WHERE id IN (${ids.join(',')})`);")).toHaveLength(1);
    expect(findings(RULE, "export const f = (db: Db, ids: string[]) => db.query(`SELECT id FROM docs WHERE id IN (${ids.map((id) => id).join(',')})`);")).toHaveLength(1);
    expect(findings(RULE, "export const f = (db: Db, on: boolean, x: string) => db.query(`SELECT id FROM docs WHERE a = ${on ? x : 1}`);")).toHaveLength(1);
  });
});

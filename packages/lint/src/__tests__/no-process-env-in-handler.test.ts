import { describe, expect, it } from 'vitest';
import { lintSource } from '../lint.js';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-process-env-in-handler';

describe('tupik/no-process-env-in-handler', () => {
  const positives: ReadonlyArray<readonly [string, string]> = [
    ['a dotted read in an arrow handler', route(`async (ctx) => ({ url: process.env.DATABASE_URL })`)],
    ['a computed string read', route(`async (ctx) => process.env['API_KEY']`)],
    ['a destructured read', route(`async (ctx) => { const { SECRET } = process.env; return SECRET; }`)],
    ['a copy of the whole object', route(`async (ctx) => { const env = process.env; return env.X; }`)],
    ['a Bun read', route(`async (ctx) => Bun.env.PORT`)],
    ['a read in a function expression handler', route(`async function (ctx) { return process.env.X; }`)],
    ['a read in a nested callback', route(`async (ctx) => [1].map(() => process.env.X)`)],
  ];

  it.each(positives)('flags %s', (_name, source) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(/defineEnv/);
    expect(result[0]?.message).toMatch(/fetch/);
  });

  it('reports each process.env read once, on the process.env node', () => {
    const source = route(`async (ctx) => process.env.A + process.env.B`);
    const diagnostics = lintSource(source, { filename: 'routes.ts' }).filter((d) => d.ruleId === RULE);
    expect(diagnostics).toHaveLength(2);
    expect(diagnostics.map((d) => d.endColumn - d.column)).toEqual(['process.env'.length, 'process.env'.length]);
  });

  it('reports a route whose options are shared by two routes only once', () => {
    const source = `import { createModule } from '@tupik/core';
const shared = { handler: async (ctx) => process.env.X };
export const a = createModule('/a').get('/:id', shared);
export const b = createModule('/b').get('/:id', shared);
`;
    expect(findings(RULE, source)).toHaveLength(1);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a module-level read', `const url = process.env.DATABASE_URL;\n` + route(`async (ctx) => url`)],
    ['a read in a startup function', `export function boot() { return process.env.PORT; }\n` + route(`async (ctx) => 1`)],
    ['a read in a helper that is not a handler', `function readKey() { return process.env.API_KEY; }\n` + route(`async (ctx) => readKey()`)],
    ['a validated value from a dependency', route(`async (ctx) => ctx.deps.env.DATABASE_URL`)],
    ['import.meta.env is not included', route(`async (ctx) => import.meta.env.VITE_URL`)],
    ['process without env', route(`async (ctx) => process.exitCode`)],
    ['process.argv', route(`async (ctx) => process.argv.length`)],
    ['an env-named object that is not process', route(`async (ctx) => config.env.X`)],
    ['a read in a module without routes', `const key = process.env.KEY;\nexport const x = key;`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });
});

import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-dynamic-code';

describe('tupik/no-dynamic-code', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['eval of a variable', `export const run = (code: string) => eval(code);`, /eval/],
    ['indirect eval', `export const run = (code: string) => (0, eval)(code);`, /eval/],
    ['new Function with a dynamic body', `export const compile = (body: string) => new Function('ctx', body);`, /Function/],
    ['Function called without new', `export const compile = (expr: string) => Function(\`return \${expr}\`)();`, /Function/],
    ['a string passed to setTimeout', `export const later = (name: string) => setTimeout('refresh("' + name + '")', 100);`, /setTimeout/],
    ['a vm script with a dynamic source', `import vm from 'node:vm';
export const run = (code: string) => vm.runInNewContext(code, {});`, /vm\.runInNewContext/],
    ['new vm.Script', `import { Script } from 'node:vm';
export const make = (code: string) => new Script(code);`, /vm\.Script/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['setTimeout with a function', `setTimeout(() => refresh(), 100);`],
    ['setTimeout with a function reference', `setTimeout(refresh, 100);`],
    ['a method named eval', `export const run = (m: Model, x: number) => m.eval(x);`],
    ['JSON.parse', `export const read = (text: string) => JSON.parse(text);`],
    ['a class named FunctionRegistry', `export const r = new FunctionRegistry(name);`],
    ['a static vm script', `import vm from 'node:vm';
vm.runInNewContext('1 + 1');`],
    ['runInContext on something that is not vm', `export const run = (sandbox: Box, code: string) => sandbox.runInContext(code);`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('covers the global forms and empty calls', () => {
    expect(findings(RULE, 'globalThis.eval(code); window.Function(body);')).toHaveLength(2);
    expect(findings(RULE, "eval(); eval('1 + 1'); new Function(); new Function('return 1');")).toHaveLength(0);
    expect(findings(RULE, 'window.setInterval(`tick(${n})`, 10);')).toHaveLength(1);
    expect(findings(RULE, 'setTimeout(...args); setTimeout();')).toHaveLength(0);
  });
});

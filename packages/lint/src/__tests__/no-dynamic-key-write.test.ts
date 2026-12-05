import { describe, expect, it } from 'vitest';
import { findings } from './helpers.js';

const RULE = 'tupik/no-dynamic-key-write';

describe('tupik/no-dynamic-key-write', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['a key read straight from the body', `settings[ctx.body.key] = ctx.body.value;`, /key that comes from the request/],
    ['a local copy of a query value', `const field = req.query.field; user[field] = true;`, /key that comes from the request/],
    ['a key destructured from the body', `const { key, value } = ctx.body; config[key] = value;`, /key that comes from the request/],
    ['a copy of a copy', `const input = ctx.body; const name = input.name; target[name] = 1;`, /key that comes from the request/],
    ['for...in over the body', `for (const k in ctx.body) out[k] = ctx.body[k];`, /key that comes from the request/],
    ['Object.entries of the body', `for (const [k, v] of Object.entries(ctx.body)) out[k] = v;`, /key that comes from the request/],
    ['Object.assign with the body', `Object.assign(user, ctx.body);`, /Object\.assign/],
    ['Object.assign into a fresh object', `const copy = Object.assign({}, req.body);`, /Object\.assign/],
    ['lodash merge with the query', `_.merge(options, c.query);`, /`merge`/],
    ['deepmerge with a copy', `const patch = ctx.body; const next = deepmerge(current, patch);`, /`deepmerge`/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
    expect(result[0]?.message).toMatch(/__proto__/);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a literal key', `user['name'] = ctx.body.name;`],
    ['a key that does not come from the request', `const k = 'name'; user[k] = ctx.body.name;`],
    ['an index from a loop counter', `for (let i = 0; i < items.length; i++) out[i] = items[i];`],
    ['a null-prototype record', `const out = Object.create(null); for (const k in ctx.body) out[k] = ctx.body[k];`],
    ['a Map', `const out = new Map(); for (const k in ctx.body) out.set(k, ctx.body[k]);`],
    ['object spread', `const copy = { ...ctx.body };`],
    ['Object.assign without request data', `Object.assign(target, defaults);`],
    ['reading with a request key', `const value = table[ctx.params.id];`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  const KEY = /key that comes from the request/;
  const idioms: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['Object.entries().forEach with a destructured pair', `Object.entries(ctx.body).forEach(([k, v]) => { out[k] = v; });`, KEY],
    ['Object.keys().forEach with the key', `Object.keys(ctx.body).forEach((k) => { out[k] = ctx.body[k]; });`, KEY],
    ['destructured handler parameter', `const h = async ({ body }) => { out[body.name] = 1; };`, KEY],
    ['renamed destructured handler parameter', `const h = async ({ body: b }) => { out[b.name] = 1; };`, KEY],
    ['await ctx.req.json()', `async function h(ctx) { const b = await ctx.req.json(); out[b.name] = 1; }`, KEY],
    ['await request.json()', `async function h(request) { const b = await request.json(); out[b.name] = 1; }`, KEY],
    ['request body on ctx.req', `out[ctx.req.body.name] = 1;`, KEY],
    ['Object.create({}) is not a null-prototype record', `const out = Object.create({}); for (const k in ctx.body) out[k] = 1;`, KEY],
    ['Reflect.set with a body key', `Reflect.set(target, ctx.body.key, ctx.body.value);`, /Reflect\.set/],
  ];

  it.each(idioms)('tracks %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  it('does not let a name tainted in one function taint another', () => {
    const source = `function a(ctx) { const k = ctx.body.key; return k; }
      function b(obj) { const k = 'name'; obj[k] = 1; }`;
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('does not let a body name in one function taint an unrelated name elsewhere', () => {
    const source = `function a() { const body = ctx.body; return body; }
      function b(out) { out[body] = 1; }`;
    expect(findings(RULE, source)).toHaveLength(0);
  });

  /** A handler body, so `return` is legal and the parser sees the code under test. */
  const inHandler = (body: string): string => `function handler(ctx, out, ALLOWED, flag, other) { ${body} }`;
  const guarded: ReadonlyArray<readonly [string, string]> = [
    ['an allow-list with has() and continue', inHandler(`const ALLOWED = new Set(['a']); for (const k in ctx.body) { if (!ALLOWED.has(k)) continue; out[k] = ctx.body[k]; }`)],
    ['Object.hasOwn in a positive branch', inHandler(`for (const k of Object.keys(ctx.body)) { if (Object.hasOwn(ALLOWED, k)) out[k] = ctx.body[k]; }`)],
    ['a positive has() around the write', inHandler(`for (const k in ctx.body) { if (ALLOWED.has(k)) out[k] = 1; }`)],
    ['a dangerous-name rejection that returns', inHandler(`for (const k in ctx.body) { if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue; out[k] = 1; }`)],
    ['a negated has() in a ||-chain that returns', inHandler(`for (const k in ctx.body) { if (!ALLOWED.has(k) || k === '__proto__') return; out[k] = 1; }`)],
  ];

  it.each(guarded)('accepts %s as a guard', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  const notGuards: ReadonlyArray<readonly [string, string]> = [
    ['a dangerous-name check whose branch only logs', inHandler(`for (const k in ctx.body) { if (k === '__proto__') console.log('x'); out[k] = 1; }`)],
    ['a guard on another key', inHandler(`for (const k in ctx.body) { if (!ALLOWED.has(other)) return; out[k] = 1; }`)],
    ['a guard after the write', inHandler(`for (const k in ctx.body) { out[k] = 1; if (!ALLOWED.has(k)) return; }`)],
    ['a guard in a block that does not hold the write', inHandler(`for (const k in ctx.body) { if (flag) { if (!ALLOWED.has(k)) return; } out[k] = 1; }`)],
    ['a guard joined with && (not always exits)', inHandler(`for (const k in ctx.body) { if (!ALLOWED.has(k) && flag) return; out[k] = 1; }`)],
    ['a guard whose exit sits in a nested function', inHandler(`for (const k in ctx.body) { if (!ALLOWED.has(k)) { [1].forEach(() => { return; }); } out[k] = 1; }`)],
  ];

  it.each(notGuards)('still flags %s', (_name, source) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(/key that comes from the request/);
  });
});

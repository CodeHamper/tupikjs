import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-unsafe-regex';

describe('tupik/no-unsafe-regex', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['a pattern from the query string', route(`(ctx) => ctx.json(ITEMS.filter((item) => new RegExp(ctx.query.q).test(item.name)))`), /built from request data/],
    ['a pattern through a local', route("(ctx) => { const term = ctx.query.term; const re = new RegExp(`^${term}`, 'i'); return ctx.json(NAMES.filter((n) => re.test(n))); }"), /built from request data/],
    ['RegExp without new', route(`(ctx) => ctx.json({ ok: RegExp(ctx.body.pattern).test(ctx.body.text) })`, '', 'post', '/'), /built from request data/],
    ['a repetition inside a repetition', `const WORDS = /^(\\w+)+$/;`, /backtracks exponentially/],
    ['a repeated class in a repeated group', `const LIST = /^([a-z]+)*$/;`, /ReDoS/],
    ['nested stars', `export const any = /(.*)*x/;`, /ReDoS/],
    ['a nested repetition in a string pattern', `const re = new RegExp('^(\\\\d+)+$');`, /ReDoS/],
    ['an unbounded count', `const re = /(?:a+){2,}b/;`, /ReDoS/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['an escaped value', route(`(ctx) => ctx.json(ITEMS.filter((item) => new RegExp(escapeRegExp(ctx.query.q), 'i').test(item.name)))`)],
    ['a fixed pattern', `const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;`],
    ['a group with a separator', `const CSV = /^(\\w+,)*\\w+$/;`],
    ['a bounded repetition', `const HEX = /^([0-9a-f]{2}){1,16}$/;`],
    ['a pattern from configuration', `export const matcher = (pattern: string) => new RegExp(pattern);`],
    ['a single repetition in a group', `const VERSION = /^v(\\d+)\\.(\\d+)$/;`],
    ['an optional group', `const PATH = /^\\/(?:[a-z]+)?$/;`],
    ['plain text search', route(`(ctx) => ctx.json(ITEMS.filter((item) => item.name.includes(ctx.query.q)))`)],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('ignores arguments that are not a pattern text', () => {
    expect(findings(RULE, 'export const a = (args: [string]) => new RegExp(...args);')).toHaveLength(0);
    expect(findings(RULE, 'export const a = new RegExp(/^[a-z]+$/, "i");')).toHaveLength(0);
    expect(findings(RULE, 'export const a = new RegExp();')).toHaveLength(0);
  });
});

import { describe, expect, it } from 'vitest';
import { findings, route } from './helpers.js';

const RULE = 'tupik/no-permissive-cors';

describe('tupik/no-permissive-cors', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['every origin with credentials', `app.use(cors({ origin: '*', credentials: true }));`, /throws at startup/],
    ['the default origin with credentials', `app.use(cors({ credentials: true }));`, /every origin allowed/],
    ['a predicate that accepts everything, with credentials', `app.use(cors({ origin: () => true, credentials: true }));`, /accepts every origin/],
    ['a substring check', `app.use(cors({ origin: (origin) => origin.includes('example.com') }));`, /attacker\.example/],
    ['a prefix check', `app.use(cors({ origin: (origin) => origin.startsWith('https://app.example.com'), credentials: true }));`, /startsWith/],
    ['a suffix without the dot', `app.use(cors({ origin: (o) => o.endsWith('example.com') }));`, /endsWith/],
    ['a pattern without anchors', `app.use(cors({ origin: (origin) => /https:\\/\\/.*\\.example\\.com/.test(origin) }));`, /\^/],
    ['the null origin with credentials', `app.use(cors({ origin: ['https://app.example'], allowNullOrigin: true, credentials: true }));`, /Origin: null/],
    ['the Origin header copied back', route(`(ctx) => ctx.header('Access-Control-Allow-Origin', ctx.req.headers.get('origin') ?? '').json({})`), /copies the request/],
    ['the Origin header in a headers object', route(`(ctx) => new Response('{}', { headers: { 'access-control-allow-origin': ctx.req.headers.get('origin'), 'access-control-allow-credentials': 'true' } })`), /copies the request/],
    ['a wildcard with credentials by hand', `export const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Credentials': 'true' };`, /browsers refuse/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a list of origins with credentials', `app.use(cors({ origin: ['https://app.example'], credentials: true }));`],
    ['a public API without credentials', `app.use(cors());\napp.use(cors({ origin: '*' }));`],
    ['an exact comparison', `app.use(cors({ origin: (origin) => ALLOWED.has(origin), credentials: true }));`],
    ['a suffix with the dot', `app.use(cors({ origin: (origin) => origin.endsWith('.example.com') }));`],
    ['an anchored pattern', `app.use(cors({ origin: (origin) => /^https:\\/\\/[a-z0-9-]+\\.example\\.com$/.test(origin) }));`],
    ['a predicate that accepts everything without credentials', `app.use(cors({ origin: () => true }));`],
    ['a wildcard by hand without credentials', `export const headers = { 'access-control-allow-origin': '*' };`],
    ['a fixed origin by hand', route(`(ctx) => ctx.header('access-control-allow-origin', 'https://app.example').json({})`)],
    ['an includes on something else', `app.use(cors({ origin: (origin) => ORIGINS.includes(origin) }));`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });

  it('reads predicates written as functions and options it cannot judge', () => {
    expect(findings(RULE, 'app.use(cors({ origin: function () { return true; }, credentials: true }));')).toHaveLength(1);
    expect(findings(RULE, 'app.use(cors({ origin: function (origin) { return LIST.includes(origin); }, credentials: true }));')).toHaveLength(0);
    expect(findings(RULE, 'app.use(cors({ origin: ({ host }) => host === HOST, credentials: true }));')).toHaveLength(0);
    expect(findings(RULE, 'app.use(cors(options));')).toHaveLength(0);
    expect(findings(RULE, 'app.use(cors({ origin: (origin) => PATTERN.test(origin) }));')).toHaveLength(0);
  });
});

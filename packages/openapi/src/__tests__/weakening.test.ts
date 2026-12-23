import { classify, createApp, createModule, withTags } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { runContractCli, runTupikCli } from '../cli.js';
import { auditApp, detectWeakenings, diffContracts, formatWeakenings, hasBreakingChanges, hasWeakenings, parseContractSnapshot, shouldFail, snapshotContract } from '../index.js';
import type { ContractSnapshot } from '../index.js';
import { typedSchema } from './fixtures.js';

type Route = Record<string, unknown>;

/** One route whose options are checked at run time only, so a test can state any rule or schema. */
function app(options: Route, path = '/:id', middleware = false) {
  const base = createModule('/notes');
  if (middleware) base.use(withTags(async (_ctx, next) => next(), 'rate-limited'));
  return createApp({ authenticate: () => null }).register(base.get(path as '/:id', { handler: () => ({}), ...options } as never));
}

const snap = (options: Route, path?: string, middleware?: boolean): ContractSnapshot => snapshotContract(app(options, path, middleware));
const weaker = (before: ContractSnapshot, after: ContractSnapshot): string[] => formatWeakenings(detectWeakenings(before, after)).split('\n').filter((line) => line !== '');
const owner = { owner: () => 'ana' };
const policy = (): boolean => true;
const responding = (schema: StandardSchemaV1, status = 200): Route => ({ access: 'authenticated', schema: { response: { [status]: schema } } });

describe('detectWeakenings: access', () => {
  const RULES = { public: 'public', optional: { auth: 'optional' }, authenticated: 'authenticated', optionalPolicy: { auth: 'optional', check: policy }, policy, owner };

  it.each([
    ['owner', 'public', 'owner/required -> public/none'],
    ['owner', 'authenticated', 'owner/required -> authenticated/required'],
    ['owner', 'policy', 'owner/required -> policy/required'],
    ['policy', 'authenticated', 'policy/required -> authenticated/required'],
    ['policy', 'optionalPolicy', 'policy/required -> policy/optional'],
    ['authenticated', 'optionalPolicy', 'authenticated/required -> policy/optional'],
    ['authenticated', 'optional', 'authenticated/required -> public/optional'],
    ['authenticated', 'public', 'authenticated/required -> public/none'],
  ] as const)('%s -> %s is weaker', (from, to, detail) => {
    expect(weaker(snap({ access: RULES[from] }), snap({ access: RULES[to] }))).toEqual([`WEAKENED access-weakened GET /notes/:id (${detail})`]);
  });

  it.each([
    ['public', 'authenticated'], ['authenticated', 'policy'], ['policy', 'owner'], ['public', 'owner'],
    ['public', 'optional'], ['optional', 'public'], ['owner', 'owner'],
  ] as const)('%s -> %s is not', (from, to) => {
    expect(weaker(snap({ access: RULES[from] }), snap({ access: RULES[to] }))).toEqual([]);
  });

  it('follows a route whose parameter was renamed, so the rename does not hide the change', () => {
    expect(weaker(snap({ access: owner }), snap({ access: 'public' }, '/:noteId'))).toEqual(['WEAKENED access-weakened GET /notes/:noteId (owner/required -> public/none)']);
    expect(weaker(snap({ access: owner }), snap({ access: owner }, '/:noteId'))).toEqual([]);
  });

  it('a removed route and a new public route are not a weaker version of an existing one', () => {
    const none = snapshotContract(createApp());
    expect(weaker(snap({ access: owner }), none)).toEqual([]);
    expect(weaker(none, snap({ access: 'public' }))).toEqual([]);
    expect(weaker(snap({ access: owner }), snap({ access: 'public' }, '/shared/list'))).toEqual([]);
  });
});

describe('detectWeakenings: data classes', () => {
  // One entry per way a schema can (or cannot) show its fields.
  const kinds: ReadonlyArray<readonly [string, (fields: readonly string[]) => StandardSchemaV1]> = [
    ['JSON Schema', (fields) => typedSchema({ type: 'object', properties: Object.fromEntries(fields.map((name) => [name, { type: 'string' }])) })],
    ['Zod', (fields) => z.object(Object.fromEntries(fields.map((name) => [name, z.string()])))],
    ['Zod array', (fields) => z.array(z.object(Object.fromEntries(fields.map((name) => [name, z.string()]))))],
    ['Valibot (no JSON Schema)', (fields) => v.object(Object.fromEntries(fields.map((name) => [name, v.string()])))],
  ];
  const marked = (schema: StandardSchemaV1, classes: Record<string, 'pii' | 'health' | 'secret'>): Route => responding(classify(schema, classes as never));

  describe.each(kinds)('%s', (_name, make) => {
    it.each(['secret', 'health', 'pii'] as const)('a field that stays and loses %s is weaker', (dataClass) => {
      const before = snap(marked(make(['id', 'token']), { token: dataClass }));
      expect(weaker(before, snap(responding(make(['id', 'token']))))).toEqual([`WEAKENED classification-weakened GET /notes/:id (response.200.token: ${dataClass} -> none)`]);
    });

    it('a lower class is weaker, a higher one is not', () => {
      const secret = snap(marked(make(['id', 'token']), { token: 'secret' }));
      const pii = snap(marked(make(['id', 'token']), { token: 'pii' }));
      expect(weaker(secret, pii)).toEqual(['WEAKENED classification-weakened GET /notes/:id (response.200.token: secret -> pii)']);
      expect(weaker(pii, secret)).toEqual([]);
    });

    it('a field that is removed with its class is not', () => {
      expect(weaker(snap(marked(make(['id', 'token']), { token: 'secret' })), snap(responding(make(['id']))))).toEqual([]);
    });
  });

  it('a class moved between an object and its fields is compared field by field', () => {
    const profile = (): StandardSchemaV1 => z.object({ profile: z.object({ name: z.string(), diagnosis: z.string() }) });
    const whole = snap(marked(profile(), { profile: 'health' }));
    expect(weaker(whole, snap(marked(profile(), { 'profile.name': 'health', 'profile.diagnosis': 'health' })))).toEqual([]);
    expect(weaker(snap(marked(profile(), { 'profile.diagnosis': 'health' })), whole)).toEqual([]);
    expect(weaker(whole, snap(marked(profile(), { 'profile.diagnosis': 'health' })))).toEqual([
      'WEAKENED classification-weakened GET /notes/:id (response.200.profile.name: health -> none)',
    ]);
  });

  it('reads dictionaries, tuples, local $refs and lazy schemas', () => {
    const cases: [string, () => StandardSchemaV1][] = [
      ['settings.*.token', () => z.object({ settings: z.record(z.string(), z.object({ token: z.string() })) })],
      ['pair.token', () => z.object({ pair: z.tuple([z.object({ token: z.string() })]) })],
      ['child.token', () => { const child = v.object({ token: v.string() }); return v.object({ child: v.lazy(() => child) }); }],
      ['ref.token', () => typedSchema({ type: 'object', properties: { ref: { $ref: '#/$defs/a~1b' } }, $defs: { 'a/b': { properties: { token: {} } } } })],
      ['map.*.token', () => typedSchema({ type: 'object', properties: { map: { patternProperties: { '^x': { properties: { token: {} } } } } } })],
    ];
    for (const [path, make] of cases) {
      expect(weaker(snap(marked(make(), { [path]: 'secret' })), snap(responding(make())))).toEqual([`WEAKENED classification-weakened GET /notes/:id (response.200.${path}: secret -> none)`]);
    }
  });

  it('a class on the whole value is compared too', () => {
    const text = (): StandardSchemaV1 => z.array(z.string());
    expect(weaker(snap(responding(classify(text(), 'secret'))), snap(responding(text())))).toEqual(['WEAKENED classification-weakened GET /notes/:id (response.200: secret -> none)']);
  });

  it('follows the fields to the status that replaced the declared one', () => {
    const make = (): StandardSchemaV1 => z.object({ id: z.string(), token: z.string() });
    const before = snap(marked(make(), { token: 'secret' }));
    expect(weaker(before, snap(responding(make(), 201)))).toEqual(['WEAKENED classification-weakened GET /notes/:id (response.201.token: secret -> none)']);
    expect(weaker(before, snap(responding(classify(make(), { token: 'secret' } as never), 201)))).toEqual([]);
  });

  it('covers request slots', () => {
    const body = (): StandardSchemaV1 => z.object({ email: z.string() });
    const before = snap({ access: 'authenticated', schema: { body: classify(body(), { email: 'pii' } as never) } });
    expect(weaker(before, snap({ access: 'authenticated', schema: { body: body() } }))).toEqual(['WEAKENED classification-weakened GET /notes/:id (body.email: pii -> none)']);
  });

  it('an opaque schema cannot show that the field was removed: it is reported, and the line says why', () => {
    const before = snap(marked(typedSchema(), { token: 'secret' }));
    expect(weaker(before, snap(responding(typedSchema())))).toEqual([
      'WEAKENED classification-weakened GET /notes/:id (response.200.token: secret -> none; the schema hides its fields, so this may be a removed field)',
    ]);
  });
});

describe('detectWeakenings: schemas and rate limit', () => {
  const object = (): StandardSchemaV1 => z.object({ id: z.string() });

  it('a request part without its schema is weaker, a new schema is not', () => {
    const validated = snap({ access: 'authenticated', schema: { params: object(), query: object() } });
    const open = snap({ access: 'authenticated' });
    expect(weaker(validated, open)).toEqual(['WEAKENED validation-removed GET /notes/:id (params)', 'WEAKENED validation-removed GET /notes/:id (query)']);
    expect(weaker(open, validated)).toEqual([]);
  });

  it('a route that declares no success response any more is weaker, another status is not', () => {
    const declared = snap(responding(object()));
    expect(weaker(declared, snap({ access: 'authenticated' }))).toEqual(['WEAKENED response-schema-removed GET /notes/:id (200)']);
    expect(weaker(declared, snap(responding(object(), 404)))).toEqual(['WEAKENED response-schema-removed GET /notes/:id (200)']);
    expect(weaker(declared, snap(responding(object(), 201)))).toEqual([]);
  });

  it('a status that stops being shaped is weaker', () => {
    expect(weaker(snap(responding(object())), snap(responding(typedSchema())))).toEqual(['WEAKENED response-unshaped GET /notes/:id (200)']);
    expect(weaker(snap(responding(typedSchema())), snap(responding(object())))).toEqual([]);
  });

  it('a rate limit that is gone is weaker, with the tag of the app', () => {
    const limited = snap({ access: 'authenticated' }, '/:id', true);
    expect(weaker(limited, snap({ access: 'authenticated' }))).toEqual(['WEAKENED rate-limit-removed GET /notes/:id']);
    expect(weaker(snap({ access: 'authenticated' }), limited)).toEqual([]);
    const tagged = app({ access: 'authenticated', tags: ['throttled'] });
    const before = snapshotContract(tagged, { rateLimitTag: 'throttled' });
    expect(weaker(before, snapshotContract(tagged, { rateLimitTag: 'throttled' }))).toEqual([]);
    expect(auditApp(app({ access: 'authenticated' }), { baseline: before, rateLimitTag: 'throttled' }).findings.map((f) => f.rule)).toContain('security-weakened');
  });
});

describe('older baselines', () => {
  const current = snap({ ...responding(typedSchema()), tags: ['rate-limited'] });

  it('a baseline without security metadata reports nothing', () => {
    for (const version of [1, 2]) {
      const old = parseContractSnapshot({ version, routes: [{ method: 'GET', path: '/notes/:id', request: { body: false, query: false, params: false, headers: false }, responses: [200] }] });
      expect(weaker(old, current)).toEqual([]);
      expect(diffContracts(old, current)).toEqual([]);
    }
  });

  it('a baseline from before this check still catches access and classes, and does not guess the new facts', () => {
    const fields = (): StandardSchemaV1 => z.object({ id: z.string(), token: z.string() });
    const written = snap({ access: owner, schema: { response: { 200: classify(fields(), { token: 'secret' } as never) } } });
    const { unshaped: _unshaped, rateLimited: _rateLimited, schemas: _schemas, ...route } = written.routes[0]!;
    const old = parseContractSnapshot({ version: 1, routes: [route] });
    expect(weaker(old, written)).toEqual([]);
    expect(weaker(old, snap({ access: 'public', schema: { response: { 200: fields() } } }))).toEqual([
      'WEAKENED access-weakened GET /notes/:id (owner/required -> public/none)',
      'WEAKENED classification-weakened GET /notes/:id (response.200.token: secret -> none)',
    ]);
    expect(weaker(old, snap({ access: owner, schema: { response: { 200: z.object({ id: z.string() }) } } }))).toEqual([]);
  });

  it('round-trips the new facts and refuses malformed ones', () => {
    const written = snapshotContract(app(responding(v.object({ id: v.string() }))));
    expect(written.routes[0]).toMatchObject({ fields: { 'response.200': ['id'] }, unshaped: [200], rateLimited: false });
    expect(parseContractSnapshot(JSON.parse(JSON.stringify(written)))).toEqual(written);
    for (const bad of [{ fields: { body: [1] } }, { fields: [] }, { unshaped: ['200'] }, { rateLimited: 'yes' }]) {
      expect(() => parseContractSnapshot({ version: 2, routes: [{ ...written.routes[0], ...bad }] })).toThrow('routes[0] is malformed');
    }
  });
});

describe('CLI: --fail-on-weakening', () => {
  const token = (classes: Record<string, 'secret'>): StandardSchemaV1 => classify(z.object({ id: z.string(), token: z.string() }), classes);
  const strict = app({ access: owner, schema: { response: { 200: token({ token: 'secret' }) } } });
  const opened = app({ access: 'public', schema: { response: { 200: token({ token: 'secret' }) } } });
  const declassified = app({ access: owner, schema: { response: { 200: token({}) } } });

  async function run(cli: typeof runTupikCli, argv: string[], current: unknown) {
    const lines: string[] = [];
    const push = (line: string): void => { lines.push(line); };
    const code = await cli(argv, {
      stdout: push,
      stderr: push,
      loadModule: async () => ({ app: current }),
      readFile: async () => JSON.stringify(snapshotContract(strict)),
      spawnCapture: async () => ({ code: 0, stdout: JSON.stringify({ diagnostics: [], fileCount: 0, errorCount: 0, warningCount: 0 }), stderr: '' }),
    });
    return { code, text: lines.join('\n') };
  }
  const check = ['check', './app.js', '--baseline', 'b.json'];

  it('contract check --format json: one object with the changes, the weakenings and the result', async () => {
    const passed = await run(runTupikCli, ['contract', ...check, '--format', 'json'], opened);
    expect(passed.code).toBe(0);
    expect(JSON.parse(passed.text)).toEqual({
      version: 1,
      status: 'pass',
      changes: diffContracts(snapshotContract(strict), snapshotContract(opened)),
      weakenings: detectWeakenings(snapshotContract(strict), snapshotContract(opened)),
    });
    const failed = await run(runContractCli, [...check, '--format=json', '--fail-on-weakening'], opened);
    expect(failed.code).toBe(1);
    expect(JSON.parse(failed.text)).toMatchObject({ status: 'fail', weakenings: [{ kind: 'access-weakened' }] });
    expect(JSON.parse((await run(runContractCli, [...check, '--format', 'json'], strict)).text)).toEqual({ version: 1, status: 'pass', changes: [], weakenings: [] });
    expect((await run(runContractCli, [...check, '--format', 'xml'], strict)).code).toBe(2);
  });

  it.each([['owner -> public', opened, 'access-weakened'], ['secret removed', declassified, 'classification-weakened']] as const)('contract check, %s: always printed, exit 1 only with the flag', async (_name, current, kind) => {
    const breaking = await run(runContractCli, [...check, '--fail-on-breaking'], current);
    expect(breaking.code).toBe(0);
    expect(breaking.text).toContain(`WEAKENED ${kind} GET /notes/:id`);
    expect((await run(runContractCli, [...check, '--fail-on-weakening'], current)).code).toBe(1);
    expect((await run(runTupikCli, ['contract', ...check, '--fail-on-breaking', '--fail-on-weakening'], current)).code).toBe(1);
  });

  it('an unchanged or stricter app passes with both flags', async () => {
    expect(await run(runContractCli, [...check, '--fail-on-breaking', '--fail-on-weakening'], strict)).toEqual({ code: 0, text: 'no changes' });
  });

  it('does not say "no changes" when only a protection changed', async () => {
    const limited = snapshotContract(app({ access: owner }, '/:id', true));
    const lines: string[] = [];
    const code = await runContractCli([...check, '--fail-on-weakening'], { stdout: (line) => { lines.push(line); }, loadModule: async () => ({ app: app({ access: owner }) }), readFile: async () => JSON.stringify(limited) });
    expect({ code, lines }).toEqual({ code: 1, lines: ['WEAKENED rate-limit-removed GET /notes/:id'] });
  });

  it.each(['audit', 'scan'])('%s reports security-weakened as a warning; the flag fails the run', async (command) => {
    const argv = [command, './app.js', '--baseline', 'b.json'];
    const plain = await run(runTupikCli, argv, declassified);
    expect(plain.code).toBe(0);
    expect(plain.text).toMatch(/WARNING .*security-weakened +GET \/notes\/:id/);
    expect((await run(runTupikCli, [...argv, '--fail-on-weakening'], declassified)).code).toBe(1);
    expect((await run(runTupikCli, [...argv, '--fail-on-weakening', '--fail-on', 'none'], declassified)).code).toBe(1);
    expect((await run(runTupikCli, [...argv, '--fail-on-weakening'], strict)).code).toBe(0);
  });

  it.each(['audit', 'scan'])('%s refuses the flag when it could never fire', async (command) => {
    const noBaseline = await run(runTupikCli, [command, './app.js', '--fail-on-weakening'], strict);
    expect(noBaseline.code).toBe(2);
    expect(noBaseline.text).toContain('--fail-on-weakening needs --baseline');
    const disabled = await run(runTupikCli, [command, './app.js', '--baseline', 'b.json', '--fail-on-weakening', '--disable', 'security-weakened'], strict);
    expect(disabled.code).toBe(2);
  });

  it('keeps the meaning of breaking and of the default audit gate', () => {
    const baseline = snapshotContract(strict);
    expect(hasBreakingChanges(diffContracts(baseline, snapshotContract(declassified)))).toBe(false);
    const report = auditApp(declassified, { baseline });
    expect(shouldFail(report, 'error')).toBe(false);
    expect(hasWeakenings(report)).toBe(true);
    expect(hasWeakenings(auditApp(declassified, { baseline, disable: ['security-weakened'] }))).toBe(false);
  });
});

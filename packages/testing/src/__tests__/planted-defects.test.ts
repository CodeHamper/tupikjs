import { classify, createApp, createModule } from '@tupik/core';
import { auditApp, detectWeakenings, diffContracts, hasBreakingChanges, parseContractSnapshot, shouldFail, snapshotContract } from '@tupik/openapi';
import * as s from '@tupik/schema/builders';
import { describe, expect, it } from 'vitest';
import { fuzz, generateAccessTests } from '../index.js';

/**
 * Planted defects against the checks that should refuse them. Each row plants one defect in the same small app and
 * states which tools notice, the misses included: a tool that stops noticing fails here, and so does one that starts
 * to (update the row then). It is a set of chosen cases, not a detection rate.
 */
interface Defects {
  readonly get?: unknown;
  readonly patch?: unknown;
  readonly list?: unknown;
  readonly classes?: Record<string, 'secret' | 'pii'>;
  readonly withoutToken?: boolean;
  readonly noResponse?: boolean;
  readonly looseInput?: boolean;
  readonly unscoped?: boolean;
  readonly numericTitle?: boolean;
}

function build(defects: Defects = {}) {
  const rows = new Map(['ana', 'bia'].map((owner) => [`n-${owner}`, { id: `n-${owner}`, ownerId: owner, title: owner, token: `T-${owner}` }]));
  const owner = (ctx: { params: { id: string } }): string | undefined => rows.get(ctx.params.id)?.ownerId;
  const fields = { id: s.string(), title: defects.numericTitle === true ? s.number() : s.string() };
  const Note = defects.withoutToken === true
    ? s.object(fields)
    : classify(s.object({ ...fields, token: s.string() }), (defects.classes ?? { token: 'secret' }) as never);
  const params = s.object({ id: defects.looseInput === true ? s.string() : s.string({ max: 64 }) });
  const body = s.object({ title: defects.looseInput === true ? s.string() : s.string({ min: 1, max: 20 }) });
  const response = defects.noResponse === true ? {} : { response: { 200: Note } };
  // The rules are planted as data, so the route options lose their static type here.
  const module = createModule('/notes')
    .get('/:id', { access: defects.get ?? { owner }, schema: { params, ...response }, handler: (ctx: never) => rows.get((ctx as { params: { id: string } }).params.id) } as never)
    .patch('/:id', {
      access: defects.patch ?? { owner },
      schema: { params, body, ...response },
      handler: (ctx: never) => {
        const { params: { id }, body: patch } = ctx as { params: { id: string }; body: { title: string } };
        const row = rows.get(id);
        return row === undefined ? new Response(null, { status: 404 }) : Object.assign(row, patch);
      },
    } as never)
    .get('/', {
      access: defects.list ?? 'authenticated',
      schema: { response: { 200: s.array(Note) } },
      handler: (ctx: never) => [...rows.values()].filter((row) => defects.unscoped === true || row.ownerId === (ctx as { principal: { id: string } | null }).principal?.id),
    } as never);
  return createApp({
    authenticate: (ctx) => {
      const id = ctx.req.headers.get('authorization')?.replace('Bearer ', '');
      return id === 'ana' || id === 'bia' ? { id } : null;
    },
  }).register(module);
}

const principals = { owner: { headers: { authorization: 'Bearer ana' } }, other: { headers: { authorization: 'Bearer bia' } } };
const fixtures = { 'GET /notes/:id': { params: { id: 'n-ana' } }, 'PATCH /notes/:id': { params: { id: 'n-ana' }, body: { title: 'x' } } };
const baseline = parseContractSnapshot(JSON.parse(JSON.stringify(snapshotContract(build()))));

/** Which tools refuse the app, plus how many access cases were generated (they shrink with the rule they come from). */
async function inspect(defects: Defects) {
  const cases = generateAccessTests(build(defects), { principals, fixtures });
  const outcomes = await Promise.allSettled(cases.map((test) => test.run()));
  const current = snapshotContract(build(defects));
  const noticed = {
    access: outcomes.some((outcome) => outcome.status === 'rejected'),
    fuzz: !(await fuzz(build(defects), { principals, fixtures, seed: 1 })).ok,
    breaking: hasBreakingChanges(diffContracts(baseline, current)),
    audit: shouldFail(auditApp(build(defects), { baseline }), 'error'),
    weakening: detectWeakenings(baseline, current).length > 0,
  };
  return { cases: cases.length, by: Object.entries(noticed).filter(([, hit]) => hit).map(([tool]) => tool) };
}

type Tool = 'access' | 'fuzz' | 'breaking' | 'audit' | 'weakening';

const MATRIX: ReadonlyArray<readonly [defect: string, defects: Defects, cases: number, by: readonly Tool[]]> = [
  ['none', {}, 7, []],
  ['GET owner -> authenticated', { get: 'authenticated' }, 5, ['fuzz', 'weakening']],
  ['GET owner -> public', { get: 'public' }, 4, ['weakening']],
  ['PATCH owner -> public', { patch: 'public' }, 4, ['weakening']],
  ['GET owner -> a policy that always passes', { get: () => true }, 5, ['fuzz', 'weakening']],
  ['list authenticated -> public', { list: 'public' }, 6, ['weakening']],
  ['secret class removed', { classes: {} }, 7, ['weakening']],
  ['secret class lowered to pii', { classes: { token: 'pii' } }, 7, ['weakening']],
  ['response schema removed', { noResponse: true }, 7, ['breaking', 'audit', 'weakening']],
  ['type of a response field changed', { numericTitle: true }, 7, ['breaking', 'audit']],
  // The rule keeps its kind, so only running it shows that it is wrong.
  ['owner answers the caller itself', { get: { owner: (ctx: { principal: { id: string } }) => ctx.principal.id } }, 7, ['access', 'fuzz']],
  // Known misses: nothing in the metadata or in the generated cases shows these.
  ['length limits removed from the input', { looseInput: true }, 7, []],
  ['list without the owner filter', { unscoped: true }, 7, []],
  // On purpose, not a defect for the ratchet: the field and its class leave together (clients still break).
  ['secret field removed', { withoutToken: true }, 7, ['breaking', 'audit']],
];

describe('planted defects x tools', () => {
  it.each(MATRIX)('%s', async (_defect, defects, cases, by) => {
    expect(await inspect(defects)).toEqual({ cases, by });
  });

  it('every tool refuses at least one defect', () => {
    const tools: readonly Tool[] = ['access', 'fuzz', 'breaking', 'audit', 'weakening'];
    for (const tool of tools) expect(MATRIX.some(([, , , by]) => by.includes(tool)), tool).toBe(true);
  });
});

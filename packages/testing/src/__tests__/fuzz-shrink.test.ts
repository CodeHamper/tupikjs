import { createApp, createModule } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { shrinkInput, smallerValues } from '../fuzz/shrink.js';
import { decodeToken, encodeToken } from '../fuzz/token.js';
import { formatFuzzReport, fuzz } from '../index.js';
import type { FuzzFailure } from '../index.js';
import { notesApp, principals, schema } from './fixtures.js';

type Body = Record<string, unknown>;

const ORDER_JSON = {
  type: 'object',
  properties: { name: { type: 'string' }, note: { type: 'string' }, amount: { type: 'number' }, tags: { type: 'array', items: { type: 'string' } } },
};

/** `POST /orders/:id` that crashes when `bug` says so. The seeded run finds it; the test looks at what is reported. */
function orders(bug: (body: Body, ctx: TupikContext) => boolean) {
  return createApp().register(
    createModule('/orders').post('/:id', {
      access: 'public',
      schema: { body: schema<Body>(ORDER_JSON) },
      handler: (ctx) => {
        const body = ctx.body;
        if (typeof body === 'object' && body !== null && !Array.isArray(body) && bug(body, ctx as unknown as TupikContext)) return new Response('boom', { status: 500 });
        return { ok: true };
      },
    }),
  );
}

const crash = (failures: readonly FuzzFailure[]): FuzzFailure => {
  const failure = failures.find((each) => each.reason === 'server-error');
  if (failure === undefined) throw new Error('the planted bug was not found');
  return failure;
};

describe('fuzz: reduced inputs', () => {
  it('reduces a planted failure to the one field and the shortest value that trigger it', async () => {
    const app = orders((body) => typeof body['note'] === 'string' && body['note'].length > 1000);
    const failure = crash((await fuzz(app, { seed: 1, runs: 200 })).failures);
    expect(failure.reproducible).toBe(true);
    expect(JSON.parse(failure.minimal.body ?? '')).toEqual({ note: 'A'.repeat(1001) });
    expect(failure.minimal.request).toBe('POST /orders/test-id');
  });

  it('keeps both fields when the failure needs both', async () => {
    const app = orders((body) => typeof body['amount'] === 'number' && body['amount'] < 0 && 'name' in body);
    const failure = crash((await fuzz(app, { seed: 1, runs: 200 })).failures);
    expect(JSON.parse(failure.minimal.body ?? '')).toEqual({ name: '', amount: -1 });
  });

  it('gives the same reduced input and token for the same seed', async () => {
    const app = orders((body) => body['amount'] === null);
    const [a, b] = [await fuzz(app, { seed: 9, runs: 200 }), await fuzz(app, { seed: 9, runs: 200 })];
    expect(a.failures.length).toBeGreaterThan(0);
    expect(a.failures).toEqual(b.failures);
  });

  it('reduces path params without leaving the route, and the query', async () => {
    const app = createApp().register(
      createModule('/files').get('/:id', {
        access: 'public',
        handler: (ctx) => {
          if (String(ctx.params['id']).includes("'") || new URL(ctx.req.url).searchParams.has('q', '../../../etc/passwd')) throw new Error('syntax error');
          return { ok: true };
        },
      }),
    );
    const requests = (await fuzz(app, { seed: 1, runs: 200 })).failures.map((failure) => failure.minimal.request);
    expect(requests).toContain("GET /files/'");
    expect(requests).toContain('GET /files/test-id?q=..%2F..%2F..%2Fetc%2Fpasswd');
  });

  it('does not touch the path of a case about a record of someone else', async () => {
    const fixtures = { 'GET /shared/:id': { params: { id: 'n1' } } };
    const report = await fuzz(notesApp({ leaky: true }), { principals, fixtures, foreignIds: ['n2'], seed: 1 });
    const cross = report.failures.filter((failure) => failure.reason === 'cross-access');
    expect(cross.map((failure) => failure.minimal.request).sort()).toEqual(['GET /shared/n1', 'GET /shared/n2']);
  });

  it('sends the extra requests after the cases, within the budget, and none for shrinkRuns: 0', async () => {
    const run = async (shrinkRuns?: number) => {
      let requests = 0;
      const app = orders((body) => (requests++, body['amount'] === null));
      const report = await fuzz(app, { seed: 9, runs: 200, ...(shrinkRuns === undefined ? {} : { shrinkRuns }) });
      return { report, requests };
    };
    const [full, off] = [await run(), await run(0)];
    expect(off.report.log).toEqual(full.report.log);
    expect(off.report.cases).toBe(full.report.cases);
    expect(off.requests).toBeLessThan(full.requests);
    expect(Object.keys(JSON.parse(crash(off.report.failures).minimal.body ?? '') as Body).length).toBeGreaterThan(1);
    await expect(fuzz(orders(() => false), { shrinkRuns: -1 })).rejects.toThrow(RangeError);
  });

  it('says when a failure does not repeat by itself, and leaves its input as it was', async () => {
    let calls = 0;
    const report = await fuzz(orders(() => (calls += 1) === 3), { seed: 1 });
    const failure = crash(report.failures);
    expect(failure.reproducible).toBe(false);
    expect(failure.minimal.request).toBe(failure.request);
    expect(formatFuzzReport(report)).toContain('(did not fail again when sent by itself)');
  });

  it('ends for every kind of value, and keeps a __proto__ member as data', () => {
    let value: unknown = JSON.parse('{"__proto__":{"x":true},"list":[1.5,-7,"abc",null,{"deep":["\\ud83d\\ude00"]}],"n":1e308}');
    let steps = 0;
    for (let next = [...smallerValues(value)].at(-1); next !== undefined; next = [...smallerValues(value)].at(-1)) {
      value = next;
      expect((steps += 1)).toBeLessThan(500);
    }
    const [first] = [...smallerValues(JSON.parse('{"a":1,"__proto__":{"x":1}}'))].filter((each) => Object.keys(each as object).join() === '__proto__');
    expect(JSON.stringify(first)).toBe('{"__proto__":{"x":1}}');
  });

  it('stops at the budget', async () => {
    let tried = 0;
    await shrinkInput({ params: {}, query: [], body: JSON.stringify('x'.repeat(4096)) }, false, 7, async () => (tried++, false));
    expect(tried).toBe(7);
  });
});

describe('fuzz: replay tokens', () => {
  const bug = (body: Body): boolean => typeof body['note'] === 'string' && body['note'].length > 60_000;

  it('sends the reduced request again from a short token, and passes once it is fixed', async () => {
    const { replay, minimal } = crash((await fuzz(orders(bug), { seed: 1, runs: 200 })).failures);
    expect(replay).toMatch(/^tf1_[A-Za-z0-9_-]+$/);
    expect(replay.length).toBeLessThan(400);

    const again = await fuzz(orders(bug), { replay });
    expect(again).toMatchObject({ ok: false, cases: 1, routes: 1 });
    expect(again.failures[0]).toMatchObject({ reason: 'server-error', minimal, replay });
    expect((await fuzz(orders(() => false), { replay })).ok).toBe(true);
  });

  it('round-trips every part of an input', async () => {
    const replay = {
      route: 'POST /a/:id', name: 'case ü', as: 'other', expect: 'foreign', fixtureHeaders: true,
      input: { params: { id: '‮\u0000' }, query: [['q', 'a'], ['q', '\uD800']], body: '{"a":' },
    } as const;
    expect(await decodeToken(await encodeToken(replay))).toEqual(replay);
  });

  it('carries no credentials, and asks for the ones the request needs', async () => {
    const fixtures = { 'GET /shared/:id': { params: { id: 'n1' }, headers: { 'x-api-key': 'k-secret' } } };
    const app = notesApp({ leaky: true });
    const failure = (await fuzz(app, { principals, fixtures, seed: 1 })).failures.find((each) => each.reason === 'cross-access');
    const replay = failure?.replay ?? '';
    const decoded = JSON.stringify(await decodeToken(replay));
    expect(decoded).not.toContain('k-secret');
    expect(decoded).not.toContain('bia');
    await expect(fuzz(app, { replay, fixtures })).rejects.toThrow('needs principals.other');
    await expect(fuzz(app, { replay, principals })).rejects.toThrow('needs the headers of the fixture "GET /shared/:id"');
    expect((await fuzz(app, { replay, principals, fixtures })).failures.map((each) => each.reason)).toContain('cross-access');
  });

  it('rejects a malformed token and one for a route the app does not have', async () => {
    const other = await encodeToken({ route: 'GET /gone', name: 'x', as: 'anonymous', expect: 'default', input: { params: {}, query: [] }, fixtureHeaders: false });
    await expect(fuzz(notesApp(), { replay: other })).rejects.toThrow('GET /gone, which the app does not have');
    for (const replay of ['', 'nope', 'tf1_', 'tf1_%%%', other.slice(0, -6), `tf1_${btoa('x')}`]) {
      await expect(fuzz(notesApp(), { replay }), replay).rejects.toThrow('invalid replay token');
    }
  });
});

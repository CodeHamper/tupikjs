import { describe, expect, it } from 'vitest';
import { classify, createApp, createModule, HttpError } from '../index.js';
import type { StandardSchemaV1, TupikContext } from '../index.js';

/**
 * Where response shaping runs and where it does not. SECURITY.md ("Output"), the README ("Data classes") and the
 * security guide of the site describe exactly this table: when a row changes, change those texts too.
 */
const row = { id: '1', email: 'ana@example.com', diagnosis: 'flu', token: 'SECRET-VALUE', internal: 'UNDECLARED-VALUE' };
type Declared = Omit<typeof row, 'internal'>;
const schema: StandardSchemaV1<unknown, Declared> & { jsonSchema: Record<string, unknown> } = {
  '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value: value as Declared }) },
  jsonSchema: { type: 'object', properties: { id: {}, email: {}, diagnosis: {}, token: {} } },
};
const Row = classify(
  schema,
  { email: 'pii', diagnosis: 'health', token: 'secret' },
);

type Context = TupikContext<Record<string, unknown>, Record<string, unknown>>;

async function send(handler: (ctx: Context) => unknown, response: 'strip' | 'validate' | 'off' = 'strip') {
  const app = createApp({ response }).register(createModule().get('/x', {
    access: 'public',
    schema: { response: { 200: Row } },
    handler: (ctx) => handler(ctx as unknown as Context) as object, // the table mixes every kind of result
  }));
  const text = await (await app.fetch(new Request('http://app.test/x'))).text();
  return { secret: text.includes(row.token), undeclared: text.includes(row.internal), pii: text.includes(row.email), health: text.includes(row.diagnosis) };
}

const json = JSON.stringify(row);
const cut = { secret: false, undeclared: false, pii: true, health: true };
const asIs = { secret: true, undeclared: true, pii: true, health: true };

describe('response shaping: what goes through it', () => {
  it.each<[string, (ctx: Context) => unknown]>([
    ['a returned object', () => row],
    ['ctx.json', (ctx) => ctx.json(row)],
    ['ctx.status(200).json', (ctx) => ctx.status(200).json(row)],
  ])('%s: undeclared and secret fields are cut, declared pii and health fields are sent', async (_name, handler) => {
    expect(await send(handler)).toEqual(cut);
  });

  it('a status without a schema loses the secret fields of the route, not the undeclared ones', async () => {
    expect(await send((ctx) => ctx.status(201).json(row))).toEqual({ ...cut, undeclared: true });
  });

  it("response: 'off' keeps undeclared fields and still removes secret ones", async () => {
    expect(await send(() => row, 'off')).toEqual({ ...cut, undeclared: true });
  });
});

describe('response shaping: what does not go through it (documented limit)', () => {
  it.each<[string, (ctx: Context) => unknown]>([
    ['new Response', () => new Response(json)],
    ['Response.json', () => Response.json(row)],
    ['ctx.text', (ctx) => ctx.text(json)],
    ['ctx.html', (ctx) => ctx.html(json)],
    ['ctx.stream', (ctx) => ctx.stream(new Response(json).body!)],
    ['a returned string', () => json],
    ['HttpError details', () => { throw new HttpError('failed', { status: 409, details: row }); }],
  ])('%s is sent as is', async (_name, handler) => {
    expect(await send(handler)).toEqual(asIs);
  });
});

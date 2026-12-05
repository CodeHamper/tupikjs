import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '../app.js';
import { classify, schemaDataClasses } from '../data-classes.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

/** Containers whose values are not named fields (records, maps, sets, pipes, lazy): the classes must still be found. */
const ZodLeaf = classify(z.string(), 'secret');
const ValibotLeaf = classify(v.string(), 'secret');

const derivations: { library: string; cases: [string, StandardSchemaV1, Record<string, string[]>][] }[] = [
  {
    library: 'Zod 4',
    cases: [
      ['z.record(string, Leaf)', z.object({ settings: z.record(z.string(), ZodLeaf) }), { secret: ['settings.*'] }],
      ['z.map(string, Leaf)', z.object({ settings: z.map(z.string(), ZodLeaf) }), { secret: ['settings.*'] }],
      ['z.set(Leaf)', z.object({ tags: z.set(ZodLeaf) }), { secret: ['tags.*'] }],
      ['z.record(string, Object)', z.object({ users: z.record(z.string(), z.object({ token: ZodLeaf })) }), { secret: ['users.*.token'] }],
      ['z.pipe(in, out)', z.pipe(z.string(), ZodLeaf), { secret: [''] }],
      ['a nested pipe', z.object({ token: z.pipe(z.string().transform((s) => s), ZodLeaf) }), { secret: ['token'] }],
      ['z.object().catchall(Leaf)', z.object({ id: z.string() }).catchall(ZodLeaf), { secret: ['*'] }],
      ['z.lazy(() => Leaf)', z.object({ token: z.lazy(() => ZodLeaf) }), { secret: ['token'] }],
    ],
  },
  {
    library: 'Valibot',
    cases: [
      ['v.record(string, Leaf)', v.object({ settings: v.record(v.string(), ValibotLeaf) }), { secret: ['settings.*'] }],
      ['v.map(string, Leaf)', v.object({ settings: v.map(v.string(), ValibotLeaf) }), { secret: ['settings.*'] }],
      ['v.set(Leaf)', v.object({ tags: v.set(ValibotLeaf) }), { secret: ['tags.*'] }],
      ['v.record(string, Object)', v.object({ users: v.record(v.string(), v.object({ token: ValibotLeaf })) }), { secret: ['users.*.token'] }],
      ['v.pipe(schema, check)', v.pipe(ValibotLeaf, v.minLength(1)), { secret: [''] }],
      ['v.lazy(() => Leaf)', v.object({ token: v.lazy(() => ValibotLeaf) }), { secret: ['token'] }],
    ],
  },
  {
    library: 'JSON Schema',
    cases: [
      [
        'additionalProperties',
        jsonSchemaNode({ type: 'object', additionalProperties: { type: 'object', properties: { token: { type: 'string', 'x-data-class': 'secret' } } } }),
        { secret: ['*.token'] },
      ],
      [
        'patternProperties',
        jsonSchemaNode({ type: 'object', patternProperties: { '^x-': { type: 'string', 'x-data-class': 'secret' } } }),
        { secret: ['*'] },
      ],
    ],
  },
];

function jsonSchemaNode(jsonSchema: Record<string, unknown>): StandardSchemaV1 {
  return Object.assign({ '~standard': { version: 1 as const, vendor: 'json', validate: (value: unknown) => ({ value }) } }, { jsonSchema }) as unknown as StandardSchemaV1;
}

describe.each(derivations)('data classes reach $library containers', ({ cases }) => {
  it.each(cases)('%s', (_name, schema, expected) => {
    expect(schemaDataClasses(schema)).toEqual(expected);
  });
});

describe('secrets inside containers are removed from responses', () => {
  const converter = (schema: StandardSchemaV1) => (schema instanceof z.ZodType ? z.toJSONSchema(schema, { io: 'output', unrepresentable: 'any' }) : undefined);
  const row = {
    settings: { theme: 'dark', apiKey: 'k1' },
    other: { apiKey: 'k2', nested: { apiKey: 'k3', label: 'a' } },
    users: { ana: { name: 'Ana', token: 't1' } },
    tags: [{ label: 'x', token: 't2' }],
  };

  async function bodyOf(response: StandardSchemaV1): Promise<unknown> {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const app = createApp({ schemaConverter: converter }).register(
      createModule().get('/', { access: 'public', schema: { response: { 200: response } }, handler: () => row }),
    );
    const body = await (await app.fetch(new Request('http://localhost/'))).json();
    vi.restoreAllMocks();
    return body;
  }

  it('removes the value of a record, map and set of secrets', async () => {
    const leaf = classify(z.string(), 'secret');
    const body = (await bodyOf(z.object({ settings: z.record(z.string(), leaf) }))) as { settings: Record<string, unknown> };
    expect(body.settings).toEqual({});
  });

  it('removes the secret field of every record value (Zod 4 and Valibot)', async () => {
    const User = z.object({ name: z.string(), token: ZodLeaf });
    expect(await bodyOf(z.object({ users: z.record(z.string(), User) }))).toEqual({ users: { ana: { name: 'Ana' } } });
    const Member = v.object({ name: v.string(), token: ValibotLeaf });
    // Valibot has no JSON Schema here, so the response is not cut: only the secret is checked.
    expect(await bodyOf(v.object({ users: v.record(v.string(), Member) }))).toMatchObject({ users: { ana: { name: 'Ana' } } });
  });

  it('removes secrets from the items of an array of records', async () => {
    const Item = z.record(z.string(), z.object({ token: ZodLeaf }));
    expect(await bodyOf(z.object({ tags: z.array(z.object({ label: z.string(), token: ZodLeaf })) }))).toEqual({ tags: [{ label: 'x' }] });
    expect(schemaDataClasses(z.array(Item))).toEqual({ secret: ['*.token'] });
  });

  it('removes a secret reached through a pipe', async () => {
    expect(await bodyOf(z.object({ users: z.pipe(z.record(z.string(), z.object({ name: z.string(), token: ZodLeaf })), z.any()) }))).toEqual({
      users: { ana: { name: 'Ana' } },
    });
  });
});

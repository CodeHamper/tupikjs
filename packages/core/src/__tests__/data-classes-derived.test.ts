import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '../app.js';
import { classify, routeDataClasses, schemaDataClasses } from '../data-classes.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

/** The classes every derived schema must keep: they live on the fields, not on the object. */
const CLASSES = { email: 'pii', diagnosis: 'health', passwordHash: 'secret' } as const;
const ALL = { pii: ['email'], health: ['diagnosis'], secret: ['passwordHash'] };
const nested = (prefix: string) => ({ pii: [`${prefix}.email`], health: [`${prefix}.diagnosis`], secret: [`${prefix}.passwordHash`] });

const ZodPatient = classify(
  z.object({ id: z.string(), name: z.string(), email: z.string(), diagnosis: z.string(), passwordHash: z.string() }),
  CLASSES,
);
const ValibotPatient = classify(
  v.object({ id: v.string(), name: v.string(), email: v.string(), diagnosis: v.string(), passwordHash: v.string() }),
  CLASSES,
);

const derivations: { library: string; cases: [string, StandardSchemaV1, object][] }[] = [
  {
    library: 'Zod 4',
    cases: [
      ['the schema itself', ZodPatient, ALL],
      ['z.array()', z.array(ZodPatient), ALL],
      ['.extend()', ZodPatient.extend({ room: z.string() }), ALL],
      ['.optional() / .nullable()', ZodPatient.optional().nullable(), ALL],
      ['.pick()', ZodPatient.pick({ id: true, email: true }), { pii: ['email'] }],
      ['.omit()', ZodPatient.omit({ passwordHash: true }), { pii: ['email'], health: ['diagnosis'] }],
      ['.partial()', ZodPatient.partial(), ALL],
      ['.partial().required()', ZodPatient.partial().required(), ALL],
      ['a nested schema', z.object({ patient: ZodPatient }), nested('patient')],
      ['a nested list', z.object({ patients: z.array(ZodPatient) }), nested('patients')],
      ['a union', z.union([ZodPatient, z.object({ kind: z.literal('none') })]), ALL],
      ['an intersection', z.intersection(ZodPatient, z.object({ room: z.string() })), ALL],
      ['a transform pipe', ZodPatient.transform((patient) => patient), ALL],
    ],
  },
  {
    library: 'Valibot',
    cases: [
      ['the schema itself', ValibotPatient, ALL],
      ['v.array()', v.array(ValibotPatient), ALL],
      ['an extended object', v.object({ ...ValibotPatient.entries, room: v.string() }), ALL],
      ['v.optional() / v.nullable()', v.nullable(v.optional(ValibotPatient)), ALL],
      ['v.pick()', v.pick(ValibotPatient, ['id', 'email']), { pii: ['email'] }],
      ['v.omit()', v.omit(ValibotPatient, ['passwordHash']), { pii: ['email'], health: ['diagnosis'] }],
      ['v.partial()', v.partial(ValibotPatient), ALL],
      ['v.pipe()', v.pipe(ValibotPatient, v.check(() => true)), ALL],
      ['a nested schema', v.object({ patient: ValibotPatient }), nested('patient')],
      ['a union', v.union([ValibotPatient, v.object({ kind: v.literal('none') })]), ALL],
      ['an intersection', v.intersect([ValibotPatient, v.object({ room: v.string() })]), ALL],
    ],
  },
];

describe.each(derivations)('data classes survive derived $library schemas', ({ cases }) => {
  it.each(cases)('%s', (_name, schema, expected) => {
    expect(schemaDataClasses(schema)).toEqual(expected);
  });
});

describe('field-level classes', () => {
  it('classify(fieldSchema, class) marks a field wherever it is used', () => {
    const Email = classify(z.email(), 'pii');
    const Contact = z.object({ email: Email, notes: z.array(z.object({ by: Email })) });
    expect(schemaDataClasses(Contact)).toEqual({ pii: ['email', 'notes.by'] });
    expect(schemaDataClasses(v.object({ cpf: classify(v.string(), 'pii') }))).toEqual({ pii: ['cpf'] });
  });

  it('reads x-data-class from a JSON Schema, also through $ref and arrays', () => {
    const json = {
      $defs: { Person: { type: 'object', properties: { email: { type: 'string', 'x-data-class': 'pii' } } } },
      type: 'object',
      properties: { people: { type: 'array', items: { $ref: '#/$defs/Person' } }, owner: { $ref: '#/$defs/Person' } },
    };
    const schema = { '~standard': { version: 1 as const, vendor: 'json', validate: (value: unknown) => ({ value }) }, jsonSchema: json };
    expect(schemaDataClasses(schema)).toEqual({ pii: ['people.email', 'owner.email'] });
  });

  it('marks a field schema instance, so a shared instance is classified everywhere (fails closed)', () => {
    const Text = z.string();
    classify(z.object({ email: Text }), { email: 'pii' });
    expect(schemaDataClasses(z.object({ nickname: Text }))).toEqual({ pii: ['nickname'] });
  });

  it('keeps a path it cannot reach on the schema object (opaque Standard Schema)', () => {
    const opaque = classify({ '~standard': { version: 1 as const, vendor: 'x', validate: (value: unknown) => ({ value: value as { cpf: string } }) } }, { cpf: 'pii' });
    expect(schemaDataClasses(opaque)).toEqual({ pii: ['cpf'] });
    expect(schemaDataClasses(z.object({ inner: z.any() }))).toEqual({});
  });

  it('stops on recursive JSON Schemas', () => {
    const json = { $defs: { Node: { type: 'object', properties: { name: { 'x-data-class': 'pii' }, children: { type: 'array', items: { $ref: '#/$defs/Node' } } } } }, $ref: '#/$defs/Node' };
    const schema = { '~standard': { version: 1 as const, vendor: 'json', validate: (value: unknown) => ({ value }) }, jsonSchema: json };
    expect(schemaDataClasses(schema)).toEqual({ pii: ['name'] });
  });
});

describe('routes built from derived schemas', () => {
  const rows = [{ id: 'p1', name: 'Ana', email: 'ana@example.com', diagnosis: 'asthma', passwordHash: 'x$', internal: 'n' }];
  const converter = (schema: StandardSchemaV1) => (schema instanceof z.ZodType ? z.toJSONSchema(schema, { io: 'output', unrepresentable: 'any' }) : undefined);

  function appWith(response: StandardSchemaV1, dev = false) {
    return createApp({ dev, exposeErrors: true, schemaConverter: converter }).register(
      createModule()
        .get('/patients', { access: 'public', schema: { response: { 200: response } }, handler: () => rows })
        .post('/patients', { access: 'public', schema: { body: ZodPatient.pick({ name: true, email: true }) }, handler: () => undefined }),
    );
  }

  it('reports the classes of every slot in the route meta', () => {
    const [list, create] = appWith(z.array(ZodPatient)).routes;
    expect(list?.meta.dataClasses).toEqual({ response: { 200: ALL } });
    expect(create && routeDataClasses(create)).toEqual({ body: { pii: ['email'] } });
  });

  it.each([
    ['z.array(Patient)', z.array(ZodPatient)],
    ['v.array(Patient)', v.array(ValibotPatient)],
  ])('removes the secret field of %s and cuts undeclared fields', async (_name, schema) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const body = await (await appWith(schema).fetch(new Request('http://localhost/patients'))).json();
    expect(body).toEqual([expect.not.objectContaining({ passwordHash: expect.anything() })]);
    if (schema instanceof z.ZodType) expect(body).toEqual([{ id: 'p1', name: 'Ana', email: 'ana@example.com', diagnosis: 'asthma' }]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('removed secret field "passwordHash"'));
    warn.mockRestore();
  });

  it('fails a derived response that carries a secret in dev', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await appWith(ZodPatient.extend({ room: z.string().optional() }).array(), true).fetch(new Request('http://localhost/patients'));
    expect(response.status).toBe(500);
    error.mockRestore();
  });
});

import { classify, createApp, createModule, type StandardSchemaV1 } from '@tupik/core';
import { generateOpenApiDocument } from '@tupik/openapi';
import { toJsonSchema } from '@valibot/to-json-schema';
import * as v from 'valibot';
import { z } from 'zod';

// «zod stays here: this recipe is about third-party validators. Zod 4 schema with classified fields|o zod fica aqui: esta receita é sobre validadores de terceiros. Schema Zod 4 com campos classificados»
const Patient = classify(
  z.object({ id: z.string(), name: z.string(), email: z.string().email(), diagnosis: z.string() }),
  { email: 'pii', diagnosis: 'health' },
);

// «Valibot: same idea, any Standard Schema works|Valibot: mesma ideia, qualquer Standard Schema serve»
const NewPatient = classify(
  v.object({ name: v.pipe(v.string(), v.minLength(1)), email: v.pipe(v.string(), v.email()) }),
  { email: 'pii' },
);

// «one converter per vendor; a converter wins over the schema's own JSON Schema|um conversor por fornecedor; o conversor vence o JSON Schema do próprio schema»
const schemaConverter = (schema: StandardSchemaV1) =>
  schema['~standard'].vendor === 'valibot' ? toJsonSchema(schema as v.GenericSchema) : z.toJSONSchema(schema as z.ZodType);

const patients = createModule('/patients')
  .access('authenticated')
  .get('/:id', {
    schema: { params: z.object({ id: z.string() }), response: { 200: Patient } },
    // «passwordHash is not declared: the response drops it|passwordHash não está declarado: a resposta o corta»
    handler: (ctx) => db.patient(ctx.params.id),
  })
  .post('/', {
    schema: { body: NewPatient },
    handler: async (ctx) => ctx.status(201).json(await db.create(ctx.body)),
  });

export const app = createApp({ authenticate, schemaConverter }).register(patients);
export const document = generateOpenApiDocument(app, { info: { title: 'Clinic', version: '1.0.0' }, schemaConverter });

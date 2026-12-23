import { classify, createApp, createModule, defineErrors } from '@tupik/core';
import * as s from '@tupik/schema/builders';

type User = { id: string; role: 'admin' | 'member' };

// «pii: personal data, health: sensitive data, secret: cut from returned data|pii: dado pessoal, health: dado sensível, secret: cortado dos dados devolvidos»
const MedicalRecord = classify(
  s.object({ id: s.string(), patientId: s.string(), diagnosis: s.string() }),
  { patientId: 'pii', diagnosis: 'health' },
);

const errors = defineErrors({
  RECORD_LOCKED: { status: 423, title: 'Record is locked' },
});

const records = createModule('/records').get('/:id', {
  schema: { params: s.object({ id: s.string() }), response: { 200: MedicalRecord } },
  // «only the owner reads it; anyone else gets 404|só o dono lê; qualquer outro recebe 404»
  access: { owner: async (ctx) => (await db.record(ctx.params.id))?.ownerId },
  errors: [errors.RECORD_LOCKED],
  handler: async (ctx) => {
    const record = await db.record(ctx.params.id);
    if (record === undefined || record.locked) return ctx.fail('RECORD_LOCKED');
    return record; // «ownerId and locked are not declared: stripped|ownerId e locked não estão declarados: cortados»
  },
});

export const app = createApp({
  authenticate: (ctx) => sessions.user(ctx.req.headers.get('authorization')),
}).register(records);

import { classify, createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';
import { z } from 'zod';
import type { Services } from './context.js';

/** The builders have no `uuid` format: an RFC 9562 UUID (versions 1 to 8, nil and max) is a pattern. */
const UUID = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;

// Zod for the patient schemas: `trim()` changes the name, and the builders never transform.
// Classes live on the field schemas: `Patient` (extend) and `PatientList` (array) keep them without another classify.
const NewPatient = classify(z.object({ name: z.string().trim().min(1).max(200), email: z.email().max(254), diagnosis: z.string().min(1).max(2000) }), {
  email: 'pii',
  diagnosis: 'health',
});
const Patient = NewPatient.extend({ id: z.string() });
const PatientList = z.array(Patient);
const PatientParams = s.object({ id: s.string({ max: 36, pattern: UUID }) });

type Patient = z.infer<typeof Patient>;
type StoreHolder = { rawStore: Map<string, unknown> };

const COLUMNS = 'id, name, email, diagnosis';

export function patientsModule({ db, tenants }: Services) {
  /** Set by `tenant()` after `verify` checked the membership; `inWorkspace` refuses requests without it. */
  const workspaceOf = (ctx: StoreHolder): string | undefined => tenants.get(ctx)?.id;
  const inWorkspace = (ctx: StoreHolder): boolean => workspaceOf(ctx) !== undefined;
  /** BOLA guard: another doctor's patient, even in the same workspace, is a 404. */
  const ownPatient = {
    check: inWorkspace,
    owner: async (ctx: StoreHolder & { params: { id: string } }) => {
      const row = await db.prepare('SELECT doctor_id FROM patients WHERE id = ?1 AND workspace_id = ?2').bind(ctx.params.id, workspaceOf(ctx)).first<{ doctor_id: string }>();
      return row?.doctor_id;
    },
  };

  return createModule('/patients', { access: { check: inWorkspace } })
    .use(tenants)
    .get('/', {
      schema: { response: { 200: PatientList } },
      handler: async (ctx) => {
        const query = db.prepare(`SELECT ${COLUMNS} FROM patients WHERE workspace_id = ?1 AND doctor_id = ?2 ORDER BY name`);
        return (await query.bind(workspaceOf(ctx), ctx.principal.id).all<Patient>()).results;
      },
    })
    .post('/', {
      schema: { body: NewPatient, response: { 201: Patient } },
      handler: async (ctx) => {
        const patient = { id: crypto.randomUUID(), ...ctx.body };
        await db
          .prepare('INSERT INTO patients (id, workspace_id, doctor_id, name, email, diagnosis) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
          .bind(patient.id, workspaceOf(ctx), ctx.principal.id, patient.name, patient.email, patient.diagnosis)
          .run();
        return ctx.status(201).json(patient);
      },
    })
    .get('/:id', {
      access: ownPatient,
      schema: { params: PatientParams, response: { 200: Patient } },
      handler: (ctx) => db.prepare(`SELECT ${COLUMNS} FROM patients WHERE id = ?1 AND workspace_id = ?2`).bind(ctx.params.id, workspaceOf(ctx)).first<Patient>(),
    })
    .delete('/:id', {
      access: ownPatient,
      schema: { params: PatientParams },
      handler: async (ctx) => {
        await db.prepare('DELETE FROM patients WHERE id = ?1 AND workspace_id = ?2').bind(ctx.params.id, workspaceOf(ctx)).run();
        return new Response(null, { status: 204 });
      },
    });
}

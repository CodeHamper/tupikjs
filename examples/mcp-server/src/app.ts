import { classify, createApp, createModule } from '@tupik/core';
import { createMcpServer } from '@tupik/mcp';
import { z } from 'zod';

export interface Doctor {
  id: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: Doctor;
  }
}

// The classes live on the fields, so `z.array(Patient)` below (and any `.extend`/`.pick`) keeps them.
const Patient = classify(z.object({ id: z.string(), name: z.string(), email: z.string(), diagnosis: z.string() }), { email: 'pii', diagnosis: 'health' });
type Patient = z.infer<typeof Patient>;

const PATIENTS: readonly (Patient & { doctorId: string })[] = [
  { id: 'p1', name: 'Ana', email: 'ana@example.com', diagnosis: 'asthma', doctorId: 'dr-costa' },
  { id: 'p2', name: 'Caio', email: 'caio@example.com', diagnosis: 'migraine', doctorId: 'dr-costa' },
  { id: 'p3', name: 'Bia', email: 'bia@example.com', diagnosis: 'diabetes', doctorId: 'dr-lima' },
];

/** Demo sign-in: the bearer token is the doctor id. Use a session or JWT in a real app. */
const DOCTORS = new Set(['dr-costa', 'dr-lima']);

const findPatient = (id: string) => PATIENTS.find((patient) => patient.id === id);
const PatientParams = z.object({ id: z.string().max(32) });
const ownedPatient = { owner: (ctx: { params: { id: string } }) => findPatient(ctx.params.id)?.doctorId };

const patients = createModule('/patients')
  .get('/', {
    access: 'authenticated',
    tags: ['mcp'],
    schema: { response: { 200: z.array(Patient) } },
    handler: (ctx) => PATIENTS.filter((patient) => patient.doctorId === ctx.principal.id),
  })
  .get('/:id', {
    access: ownedPatient,
    tags: ['mcp'],
    schema: { params: PatientParams, response: { 200: Patient } },
    handler: (ctx) => findPatient(ctx.params.id),
  })
  // Not tagged: the full chart stays in the doctor's own UI, never a tool.
  .get('/:id/chart', {
    access: ownedPatient,
    schema: { params: PatientParams, response: { 200: Patient } },
    handler: (ctx) => findPatient(ctx.params.id),
  });

export const app = createApp({
  authenticate: (ctx) => {
    const id = ctx.req.headers.get('authorization')?.replace(/^Bearer /, '');
    return id !== undefined && DOCTORS.has(id) ? { id } : null;
  },
}).register(patients);

export default app;

/** Tools are the routes tagged `mcp`; `pii` and `health` fields are removed unless `allowDataClasses` lists them. */
export const mcp = createMcpServer(app, {
  name: 'clinic',
  version: '1.0.0',
  instructions: 'Look up the patients of the signed-in doctor.',
});

import { createTypedClient } from '@tupik/client';
import { beforeAll, describe, expect, it } from 'vitest';
import type { SaasApp } from '../src/app.js';
import { APP_ORIGIN } from './support/app.js';
import type { Browser } from './support/browser.js';
import { clinic } from './support/clinic.js';

const NEW_PATIENT = { name: 'Rui', email: 'rui@example.com', diagnosis: 'hypertension' };

/** The typed client generated from the app type, running through a signed-in tab. */
function clientOf(tab: Browser) {
  return createTypedClient<SaasApp>({ baseUrl: APP_ORIGIN, fetch: (input, init) => tab.fetch(new Request(input, init)) });
}

describe('patients (multi-tenant, owner)', () => {
  let setup: Awaited<ReturnType<typeof clinic>>;
  let patientId = '';

  beforeAll(async () => {
    setup = await clinic();
    const created = await clientOf(setup.ana).post('/patients', { body: NEW_PATIENT });
    if (!created.ok) throw new Error('could not create the patient');
    patientId = created.data.id;
  });

  it('serves the doctor who owns the record, typed end to end', async () => {
    const result = await clientOf(setup.ana).get('/patients/:id', { params: { id: patientId } });
    expect(result.ok && result.data).toEqual({ id: patientId, ...NEW_PATIENT });
  });

  it('hides it from another doctor of the same workspace (BOLA → 404)', async () => {
    const result = await clientOf(setup.bia).get('/patients/:id', { params: { id: patientId } });
    expect(!result.ok && result.kind === 'problem' && result.error.code).toBe('NOT_FOUND');
    expect(await (await setup.bia.send('GET', '/patients')).json()).toEqual([]);
  });

  it('refuses a workspace the user does not belong to', async () => {
    const response = await setup.carl.send('GET', '/patients');
    expect([response.status, ((await response.json()) as { code: string }).code]).toEqual([403, 'TENANT_FORBIDDEN']);
  });

  it('validates input before the handler runs', async () => {
    expect((await setup.ana.send('POST', '/patients', { ...NEW_PATIENT, email: 'not-an-email' })).status).toBe(400);
    expect((await setup.ana.send('GET', '/patients/not-a-uuid')).status).toBe(400);
  });
});

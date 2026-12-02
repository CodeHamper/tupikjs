import { fuzz, generateAccessTests } from '@tupik/testing';
import { describe, expect, it } from 'vitest';
import { browser } from './support/browser.js';
import { clinic } from './support/clinic.js';

const setup = await clinic();
const created = await setup.ana.send('POST', '/patients', { name: 'Rui', email: 'rui@example.com', diagnosis: 'hypertension' });
const { id: anaPatient } = (await created.json()) as { id: string };
const bobPatient = await setup.bia.send('POST', '/patients', { name: 'Bob', email: 'bob@example.com', diagnosis: 'asthma' });
const { id: biaPatient } = (await bobPatient.json()) as { id: string };

// `csrf()` runs before `access`: a request without a principal still needs a CSRF pair to reach the 401, so the
// anonymous case carries a guest tab's pair.
const guest = browser(setup.app);
await guest.send('GET', '/auth/me');
const principals = { owner: setup.ana.principal(), other: setup.bia.principal(), anonymous: { headers: guest.csrfHeaders() } };

const fixtures = {
  'POST /patients': { body: { name: 'Eva', email: 'eva@example.com', diagnosis: 'flu' } },
  'GET /patients/:id': { params: { id: anaPatient } },
  'DELETE /patients/:id': { params: { id: anaPatient } },
  'POST /auth/signup': { body: { email: 'new@clinic.example', password: 'a long enough password', name: 'New', workspace: 'New' } },
  'POST /auth/login': { body: { email: 'ana@clinic.example', password: 'a long enough password' } },
};

describe('generated access tests', () => {
  for (const test of generateAccessTests(setup.app, { principals, fixtures })) (test.skip === undefined ? it : it.skip)(test.name, test.run);
});

describe('fuzzing with both principals', () => {
  it('finds no 5xx, no leaked field and no cross access', async () => {
    const report = await fuzz(setup.app, { principals, fixtures, foreignIds: [biaPatient], seed: 1, runs: 10 });
    expect(report.failures).toEqual([]);
  });
});

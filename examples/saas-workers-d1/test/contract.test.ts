import { describe, expect, it } from 'vitest';
import { clinic } from './support/clinic.js';

const setup = await clinic();

describe('OpenAPI and data subject requests', () => {
  it('publishes OpenAPI 3.1 with access, data classes and the session scheme', async () => {
    const doc = (await (await setup.ana.send('GET', '/openapi.json')).json()) as {
      openapi: string;
      paths: Record<string, Record<string, { security?: unknown; 'x-access'?: string }>>;
      components: { securitySchemes: Record<string, unknown> };
    };
    const getPatient = doc.paths['/patients/{id}']?.['get'];
    expect(doc.openapi).toBe('3.1.0');
    expect(getPatient?.['x-access']).toBe('owner');
    expect(getPatient?.security).toEqual([{ session: [] }]);
    expect(JSON.stringify(getPatient)).toContain('"x-data-class":"health"');
  });

  it('exports and erases the signed-in user (LGPD/GDPR)', async () => {
    const exported = (await (await setup.carl.send('GET', '/privacy/export')).json()) as { data: { user: { email: string } } };
    expect(exported.data.user.email).toBe('carl@other.example');
    expect((await setup.carl.send('DELETE', '/privacy/data')).status).toBe(202);
    // Every session of the erased user is revoked.
    expect(await (await setup.carl.send('GET', '/auth/me')).json()).toEqual({ userId: null });
  });
});

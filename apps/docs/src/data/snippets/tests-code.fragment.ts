import { fuzz, generateAccessTests } from '@tupik/testing';

const principals = {
  owner: { headers: { authorization: 'Bearer ana' } },
  other: { headers: { authorization: 'Bearer bia' } },
  // «optional: what a request without a principal still carries (an anonymous CSRF pair)|opcional: o que um pedido sem principal ainda leva (um par CSRF anônimo)»
  anonymous: { headers: { 'x-csrf-token': anonCsrf }, cookies: { '__Host-tupik_csrf': anonCsrf } },
};
const fixtures = {
  'GET /notes/:id': { params: { id: 'note-of-ana' } }, // «a record owned by principals.owner|um registro do principals.owner»
  'POST /notes': { body: { title: 'x' } },
};

for (const c of generateAccessTests(app, { principals, fixtures })) (c.skip ? it.skip : it)(c.name, c.run);

it('survives hostile input', async () => {
  const report = await fuzz(app, { principals, fixtures, foreignIds: ['note-of-bia'], seed: 1 });
  expect(report.failures).toEqual([]);
});

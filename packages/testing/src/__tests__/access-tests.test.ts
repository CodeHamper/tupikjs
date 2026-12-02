import { describe, expect, it } from 'vitest';
import { generateAccessTests } from '../index.js';
import { notesApp, principals } from './fixtures.js';

const fixtures = {
  'GET /notes/:id': { params: { id: 'n1' } },
  'GET /shared/:id': { params: { id: 'n1' } },
  'POST /notes': { body: { title: 'x' } },
};

describe('generateAccessTests', () => {
  it('generates 401 cases for authenticated routes and BOLA cases for owner routes', () => {
    const cases = generateAccessTests(notesApp(), { principals, fixtures });
    expect(cases.map((c) => c.name)).toEqual([
      'GET /notes rejects an anonymous request (401)',
      'GET /notes/:id rejects an anonymous request (401)',
      'GET /notes/:id serves the owner',
      "GET /notes/:id hides the owner's record from another principal",
      'POST /notes rejects an anonymous request (401)',
      'GET /shared/:id rejects an anonymous request (401)',
      'GET /shared/:id serves the owner',
      "GET /shared/:id hides the owner's record from another principal",
    ]);
  });

  it('passes on a correct app', async () => {
    for (const c of generateAccessTests(notesApp(), { principals, fixtures })) {
      expect(c.skip).toBeUndefined();
      await c.run();
    }
  });

  it('skips cases that need a fixture and says which one', () => {
    const cases = generateAccessTests(notesApp(), { principals });
    const owner = cases.find((c) => c.name === 'GET /notes/:id serves the owner');
    expect(owner?.skip).toBe("needs fixtures['GET /notes/:id'] with the params of a record owned by principals.owner");
    expect(cases.find((c) => c.name === 'POST /notes rejects an anonymous request (401)')?.skip).toMatch(/fixtures\['POST \/notes'\].*validated before access/);
    expect(cases.find((c) => c.name === 'GET /notes rejects an anonymous request (401)')?.skip).toBeUndefined();
  });

  it('fails with a teaching message when another principal reads the record', async () => {
    const leaky = generateAccessTests(notesApp({ leaky: true }), { principals, fixtures });
    const bola = leaky.find((c) => c.name === "GET /shared/:id hides the owner's record from another principal");
    // With the leak the route is no longer an owner route, so the BOLA case is not generated...
    expect(bola).toBeUndefined();
    // ...but a hand-written owner fixture on a wrong app still fails loudly.
    const wrong = generateAccessTests(notesApp(), { principals: { owner: principals.owner, other: principals.owner }, fixtures });
    const run = wrong.find((c) => c.name === "GET /notes/:id hides the owner's record from another principal")?.run;
    await expect(run?.()).rejects.toThrow('GET /notes/n1 as principals.other answered 200; expected 403 or 404 (another principal can read this record: BOLA)');
  });
});

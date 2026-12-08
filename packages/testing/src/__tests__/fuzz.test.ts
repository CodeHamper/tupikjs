import { describe, expect, it } from 'vitest';
import { classify, createApp, createModule } from '@tupik/core';
import { formatFuzzReport, fuzz } from '../index.js';
import { notesApp, principals } from './fixtures.js';

const fixtures = {
  'GET /notes/:id': { params: { id: 'n1' } },
  'GET /shared/:id': { params: { id: 'n1' } },
  'POST /notes': { body: { title: 'hello', tags: ['a'] } },
};

describe('fuzz', () => {
  it('finds nothing on a correct app and reports what it ran', async () => {
    const report = await fuzz(notesApp(), { principals, fixtures, seed: 42 });
    expect(report.failures).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.routes).toBe(5);
    expect(report.cases).toBeGreaterThan(40);
  });

  it('varies the captures of wildcard routes too', async () => {
    const files = createModule('/files').get('/*path', {
      access: 'public',
      handler: (ctx) => {
        if (String(ctx.params['path']).length > 1000) throw new Error('too long for the handler');
        return { ok: true };
      },
    });
    const report = await fuzz(createApp().register(files), { seed: 1, runs: 100 });
    expect(report.failures.some((f) => f.reason === 'server-error' && f.case.includes('params.path'))).toBe(true);
  });

  it('is deterministic for a seed', async () => {
    const a = await fuzz(notesApp({ broken: true }), { principals, fixtures, seed: 7 });
    const b = await fuzz(notesApp({ broken: true }), { principals, fixtures, seed: 7 });
    expect(a.failures.map((f) => f.case)).toEqual(b.failures.map((f) => f.case));
    expect(a.cases).toBe(b.cases);
  });

  it('reports a 500 with the input that caused it', async () => {
    const report = await fuzz(notesApp({ broken: true }), { principals, fixtures, seed: 1 });
    const crashes = report.failures.filter((f) => f.reason === 'server-error');
    expect(crashes.every((f) => f.route === 'POST /notes')).toBe(true);
    expect(crashes.map((f) => f.case)).toContain('body: null');
    expect(crashes.some((f) => f.case.startsWith('body.title: wrong type'))).toBe(true);
    expect(report.ok).toBe(false);
  });

  it('reports cross access and health data sent to another principal', async () => {
    const report = await fuzz(notesApp({ leaky: true }), { principals, fixtures, seed: 1 });
    const reasons = report.failures.filter((f) => f.route === 'GET /shared/:id').map((f) => f.reason);
    expect(reasons).toContain('cross-access');
    expect(reasons).toContain('leaked-field');
    expect(report.failures.find((f) => f.reason === 'leaked-field')?.detail).toBe('diagnosis (health) sent to principals.other');
  });

  it('reports classified fields that leak in an error response', async () => {
    const error = { '~standard': { version: 1 as const, vendor: 'test', validate: (value: unknown) => ({ value }) } };
    const app = createApp().register(createModule('/tokens').post('/', {
      access: 'public',
      schema: { response: { 200: classify(error, { token: 'secret' }) } },
      // A raw Response skips the core's response shaping, so the secret really goes out.
      handler: () => Response.json({ error: 'bad input', token: 'leaked' }, { status: 400 }),
    }));
    const report = await fuzz(app, { principals, seed: 1, runs: 1 });
    expect(report.failures.find((f) => f.reason === 'leaked-field')?.detail).toBe('token (secret) sent to an anonymous request');
  });

  it('tries ids of other principals on owner routes', async () => {
    const report = await fuzz(notesApp(), { principals, fixtures, foreignIds: ['n2'], seed: 3 });
    expect(report.failures).toEqual([]);
    expect(report.log.some((entry) => entry.case === 'params.id: foreign id n2' && entry.status === 404)).toBe(true);
  });

  it('detects prototype pollution caused by a handler', async () => {
    const app = createApp().register(createModule('/merge').post('/', {
      access: 'public',
      handler: (ctx) => {
        const target: Record<string, unknown> = {};
        const merge = (into: Record<string, unknown>, from: unknown): void => {
          for (const [key, value] of Object.entries(from as Record<string, unknown>)) {
            if (typeof value === 'object' && value !== null) merge((into[key] ??= {}) as Record<string, unknown>, value);
            else into[key] = value;
          }
        };
        merge(target, ctx.body);
        return { ok: true };
      },
    }));
    const report = await fuzz(app, { seed: 1 });
    expect(report.failures.map((f) => f.reason)).toContain('prototype-pollution');
    expect(({} as Record<string, unknown>)['tupikPolluted']).toBeUndefined();
  });

  it('works without JSON Schema, with generic inputs', async () => {
    const app = createApp().register(createModule('/x').post('/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params.id }) }));
    const report = await fuzz(app, { seed: 5, runs: 10 });
    expect(report.ok).toBe(true);
    // 9 body-shape attacks and 2 query pollution keys always run; 10 sampled variations.
    expect(report.cases).toBe(21);
  });

  it('formats a readable report', async () => {
    const report = await fuzz(notesApp({ broken: true }), { principals, fixtures, seed: 1 });
    const text = formatFuzzReport(report);
    expect(text).toMatch(/^FAIL server-error POST \/notes/m);
    expect(text.split('\n').at(-1)).toMatch(/^\d+ cases on 5 routes \(seed 1\): \d+ failures?$/);
  });
});

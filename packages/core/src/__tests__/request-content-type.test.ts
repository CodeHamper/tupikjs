import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

const body: StandardSchemaV1 = { '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value }) } };

describe('the body of a route with a schema', () => {
  it('is read for every spelling of a JSON media type', async () => {
    const app = createApp();
    const seen: unknown[] = [];
    app.register(createModule().access('public').post('/p', { schema: { body }, handler: (ctx) => { seen.push(ctx.body); return { ok: true }; } }));
    for (const contentType of ['application/json; charset=utf-8', 'Application/JSON ', 'application/json ; x=1;', 'application/vnd.api+json']) {
      const response = await app.fetch(new Request('http://localhost/p', { method: 'POST', headers: { 'content-type': contentType }, body: '{"a":1}' }));
      expect(response.status, contentType).toBe(200);
    }
    expect(seen).toEqual([{ a: 1 }, { a: 1 }, { a: 1 }, { a: 1 }]);
  });

  it('answers 415 and never reaches the handler for two media types or a non-JSON one', async () => {
    const app = createApp();
    let calls = 0;
    app.register(createModule().access('public').post('/p', { schema: { body }, handler: () => void (calls += 1) }));
    for (const contentType of ['application/json, text/plain', 'text/plain']) {
      const response = await app.fetch(new Request('http://localhost/p', { method: 'POST', headers: { 'content-type': contentType }, body: '{"a":1}' }));
      expect(response.status, contentType).toBe(415);
    }
    expect(calls).toBe(0);
  });
});

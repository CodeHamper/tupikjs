import { describe, expect, it } from 'vitest';
import { classify, createApp, createModule } from '@tupik/core';
import { auditApp } from '../index.js';
import type { AuditFinding } from '../index.js';
import { typedSchema } from './fixtures.js';

// End to end with the core: the route's `unshaped` statuses come from the registration of the app itself.
const noop = () => ({});
const opaque = typedSchema<{ id: string; passwordHash: string }>();

function shapedFindings(findings: readonly AuditFinding[]): AuditFinding[] {
  return findings.filter((f) => f.rule === 'response-not-shaped' && f.severity === 'warning');
}

function appWith(response: Record<number, ReturnType<typeof typedSchema<unknown>>>, options: Parameters<typeof createApp>[0] = { authenticate: () => null }) {
  return createApp(options).register(createModule('/users').get('/:id', {
    access: 'authenticated',
    schema: { response },
    handler: noop,
  }));
}

describe('response-not-shaped with createApp', () => {
  it('warns for a response whose schema has no field list', () => {
    const findings = shapedFindings(auditApp(appWith({ 200: opaque })).findings);
    expect(findings).toEqual([expect.objectContaining({ method: 'GET', path: '/users/:id', message: expect.stringContaining('sends the response of 200 as is') })]);
  });

  it('is cleared by classify with fields, which tells the core the fields', () => {
    const shaped = classify(typedSchema<{ id: string; passwordHash: string }>(), { passwordHash: 'secret' }, { fields: ['id', 'passwordHash'] });
    expect(shapedFindings(auditApp(appWith({ 200: shaped })).findings)).toEqual([]);
  });

  it('is cleared by a JSON Schema with properties', () => {
    const json = typedSchema<{ id: string }>({ type: 'object', properties: { id: { type: 'string' } } });
    expect(shapedFindings(auditApp(appWith({ 200: json })).findings)).toEqual([]);
  });

  it('is cleared by a schemaConverter given to createApp', () => {
    const app = appWith({ 200: opaque }, {
      authenticate: () => null,
      schemaConverter: () => ({ type: 'object', properties: { id: { type: 'string' } } }),
    });
    expect(shapedFindings(auditApp(app).findings)).toEqual([]);
  });

  it('does not warn for a 204, which has no body', () => {
    const app = createApp({ authenticate: () => null }).register(createModule('/users').delete('/:id', {
      access: 'authenticated',
      schema: { response: { 204: opaque } },
      handler: noop,
    }));
    expect(shapedFindings(auditApp(app).findings)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { createApp, createModule, classify } from '@tupik/core';
import type { RouteMeta, RouteSchema } from '@tupik/core';
import { acceptAudit, auditApp, auditToSarif, shouldFail } from '../index.js';
import type { AuditFinding, AuditOptions } from '../index.js';
import { typedSchema } from './fixtures.js';

const noop = () => ({});
const IDEMPOTENT = 'idempotency-without-principal';

function ruleFindings(findings: readonly AuditFinding[], rule: string): AuditFinding[] {
  return findings.filter((f) => f.rule === rule);
}

describe('idempotency-without-principal', () => {
  function app(access: 'public' | 'authenticated', tags: string[]) {
    return createApp({ authenticate: () => null }).register(createModule('/orders').post('/', { access, tags, handler: noop }));
  }

  it('warns on an authenticated route that shares its idempotency keys', () => {
    const report = auditApp(app('authenticated', [IDEMPOTENT]));
    expect(ruleFindings(report.findings, IDEMPOTENT)).toEqual([
      expect.objectContaining({ severity: 'warning', method: 'POST', path: '/orders' }),
    ]);
    expect(ruleFindings(report.findings, IDEMPOTENT)[0]?.message).toContain('principal: false');
    expect(shouldFail(report, 'warning')).toBe(true);
  });

  it('is silent when the route has no such tag (a principal, or principal: false)', () => {
    expect(ruleFindings(auditApp(app('authenticated', [])).findings, IDEMPOTENT)).toEqual([]);
  });

  it('is a note on a public route: anyone may call it, so sharing keys adds little', () => {
    const report = auditApp(app('public', [IDEMPOTENT]));
    expect(ruleFindings(report.findings, IDEMPOTENT)).toEqual([expect.objectContaining({ severity: 'note' })]);
    expect(shouldFail(auditApp(app('public', [IDEMPOTENT]), { disable: ['public-write', 'write-without-rate-limit'] }), 'warning')).toBe(false);
  });

  it('is accepted with acceptAudit like any other rule', () => {
    const report = auditApp(app('authenticated', [IDEMPOTENT, acceptAudit(IDEMPOTENT, 'the order key is global by design')]));
    expect(ruleFindings(report.findings, IDEMPOTENT)).toEqual([
      expect.objectContaining({ severity: 'note', accepted: 'the order key is global by design' }),
    ]);
  });

  it('is reported by the SARIF rule table as a warning', () => {
    const rules = auditToSarif(auditApp(app('authenticated', []))).runs[0]?.tool.driver.rules ?? [];
    expect(rules.find((rule) => rule.id === IDEMPOTENT)?.defaultConfiguration.level).toBe('warning');
  });

  it('can be disabled', () => {
    expect(ruleFindings(auditApp(app('authenticated', [IDEMPOTENT]), { disable: [IDEMPOTENT] }).findings, IDEMPOTENT)).toEqual([]);
  });
});

/** A route as a core that reports `unshaped` would build it (the field is read defensively by the audit). */
interface FakeRoute {
  method: string;
  path: string;
  schema?: RouteSchema;
  meta: RouteMeta & { readonly unshaped?: readonly number[] };
}

function fakeMeta(overrides: Partial<RouteMeta> & { unshaped?: readonly number[] } = {}): RouteMeta & { readonly unshaped?: readonly number[] } {
  return {
    access: 'authenticated',
    auth: 'required',
    dataClasses: {},
    errors: [],
    tags: new Set<string>(),
    ...overrides,
  };
}

function fakeApp(...routes: FakeRoute[]) {
  return { routes };
}

const opaque = typedSchema<unknown>();

describe('response-not-shaped', () => {
  it('warns for a declared status whose schema has no field list', () => {
    const report = auditApp(fakeApp({
      method: 'GET',
      path: '/users/:id',
      schema: { response: { 200: opaque, 404: opaque } },
      meta: fakeMeta({ unshaped: [200] }),
    }));
    const found = ruleFindings(report.findings, 'response-not-shaped');
    expect(found).toEqual([expect.objectContaining({ severity: 'warning', method: 'GET', path: '/users/:id' })]);
    expect(found[0]?.message).toContain('sends the response of 200 as is');
    expect(found[0]?.message).toContain('classify(schema, classes, { fields })');
  });

  it('lists every unshaped status of a route, in order, in one finding', () => {
    const report = auditApp(fakeApp({ method: 'POST', path: '/x', schema: { response: { 201: opaque, 200: opaque } }, meta: fakeMeta({ unshaped: [201, 200] }) }));
    expect(ruleFindings(report.findings, 'response-not-shaped')[0]?.message).toContain('sends the response of 200, 201 as is');
  });

  it('reads a route built by a core without the field as having no unshaped status', () => {
    const report = auditApp(fakeApp({ method: 'GET', path: '/x', schema: { response: { 200: opaque } }, meta: fakeMeta() }));
    expect(ruleFindings(report.findings, 'response-not-shaped')).toEqual([]);
  });

  it('is cleared for a status that schemaConverter gives a field list', () => {
    const route: FakeRoute = { method: 'GET', path: '/users/:id', schema: { response: { 200: opaque } }, meta: fakeMeta({ unshaped: [200] }) };
    const options: AuditOptions = {
      schemaConverter: () => ({ type: 'object', properties: { id: { type: 'string' } } }),
    };
    expect(ruleFindings(auditApp(fakeApp(route), options).findings, 'response-not-shaped')).toEqual([]);
    const stillOpaque: AuditOptions = { schemaConverter: () => ({ type: 'string' }) };
    expect(ruleFindings(auditApp(fakeApp(route), stillOpaque).findings, 'response-not-shaped')).toHaveLength(1);
  });

  it('is a warning that shows in the SARIF rule table', () => {
    const rules = auditToSarif(auditApp(fakeApp({ method: 'GET', path: '/x', meta: fakeMeta() }))).runs[0]?.tool.driver.rules ?? [];
    expect(rules.find((rule) => rule.id === 'response-not-shaped')?.defaultConfiguration.level).toBe('warning');
  });
});

describe('response-not-shaped on routes without a response schema', () => {
  it('is a note on a route that declares no response schema, so --fail-on warning is not affected', () => {
    const report = auditApp(createApp({ authenticate: () => null }).register(createModule('/ping').get('/', { access: 'public', handler: noop })));
    const found = ruleFindings(report.findings, 'response-not-shaped');
    expect(found).toEqual([expect.objectContaining({ severity: 'note', method: 'GET', path: '/ping' })]);
    expect(found[0]?.message).toContain('declares no response schema');
    expect(shouldFail(report, 'warning')).toBe(false);
  });

  it('names the input data in the note when the route handles pii, and stays a note', () => {
    const body = classify(typedSchema<{ email: string }>({ type: 'object' }), { email: 'pii' });
    const report = auditApp(createApp({ authenticate: () => null }).register(createModule('/invite').post('/', {
      access: 'authenticated',
      schema: { body },
      tags: ['rate-limited'],
      handler: noop,
    })));
    const found = ruleFindings(report.findings, 'response-not-shaped');
    expect(found).toEqual([expect.objectContaining({ severity: 'note' })]);
    expect(found[0]?.message).toContain('handles body.email (pii)');
    // sensitive-data is a warning by design (the data map inventory); the response note itself does not add one.
    expect(shouldFail(auditApp(createApp({ authenticate: () => null }).register(createModule('/invite').post('/', { access: 'authenticated', schema: { body }, tags: ['rate-limited'], handler: noop })), { disable: ['sensitive-data'] }), 'warning')).toBe(false);
  });

  it('is silent when the route declares a response schema', () => {
    const report = auditApp(createApp({ authenticate: () => null }).register(createModule('/me').get('/', {
      access: 'authenticated',
      schema: { response: { 200: typedSchema<{ id: string }>({ type: 'object', properties: { id: { type: 'string' } } }) } },
      handler: noop,
    })));
    expect(ruleFindings(report.findings, 'response-not-shaped')).toEqual([]);
  });

  it('can be accepted with acceptAudit', () => {
    const report = auditApp(createApp({ authenticate: () => null }).register(createModule('/ping').get('/', {
      access: 'public',
      tags: [acceptAudit('response-not-shaped', 'status-only endpoint')],
      handler: noop,
    })));
    expect(ruleFindings(report.findings, 'response-not-shaped')).toEqual([expect.objectContaining({ severity: 'note', accepted: 'status-only endpoint' })]);
  });
});

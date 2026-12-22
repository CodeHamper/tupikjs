import { describe, expect, it } from 'vitest';
import { classify, createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { acceptAudit, auditApp, auditToSarif, formatAuditText, shouldFail } from '../index.js';
import type { AuditFinding } from '../index.js';
import { typedSchema } from './fixtures.js';

const noop = () => ({});

function signupApp(tags: string[], fields: { email?: boolean; diagnosis?: boolean } = { email: true }) {
  const body = typedSchema<{ email: string; name: string; diagnosis: string }>({ type: 'object' });
  const classes: Record<string, 'pii' | 'health'> = {};
  if (fields.email !== false) classes['email'] = 'pii';
  if (fields.diagnosis === true) classes['diagnosis'] = 'health';
  return createApp({ authenticate: () => null }).register(
    createModule('/signup').post('/', { access: 'public', schema: { body: classify(body, classes) }, tags, handler: noop }),
  );
}

function sensitive(report: { findings: readonly AuditFinding[] }): AuditFinding | undefined {
  return report.findings.find((f) => f.rule === 'public-sensitive-data');
}

describe('acceptAudit without a scope', () => {
  it('keeps the tag format and the note', () => {
    expect(acceptAudit('public-sensitive-data', ' sign-up needs the e-mail ')).toBe('audit-accept:public-sensitive-data=sign-up needs the e-mail');
    const finding = sensitive(auditApp(signupApp([acceptAudit('public-sensitive-data', 'sign-up needs the e-mail')])));
    expect(finding).toMatchObject({ severity: 'note', accepted: 'sign-up needs the e-mail' });
    expect(finding?.acceptedScope).toBeUndefined();
  });

  it('keeps covering a field added later (documented: scope the acceptance for sensitive data)', () => {
    const finding = sensitive(auditApp(signupApp([acceptAudit('public-sensitive-data', 'sign-up')], { email: true, diagnosis: true })));
    expect(finding).toMatchObject({ severity: 'note', accepted: 'sign-up' });
  });
});

describe('acceptAudit with a scope', () => {
  it('encodes the scope in an unambiguous tag and keeps reasons with separators intact', () => {
    expect(acceptAudit('public-sensitive-data', 'by design', { classes: ['pii'], fields: ['body.email'] }))
      .toBe('audit-accept:public-sensitive-data;classes:pii;fields:body.email=by design');
    const tag = acceptAudit('sensitive-data', 'a=b; c:d', { classes: ['pii'] });
    expect(tag).toBe('audit-accept:sensitive-data;classes:pii=a=b; c:d');
    const finding = sensitive(auditApp(signupApp([tag]), {}));
    expect(finding?.accepted).toBeUndefined(); // public route: the rule is public-sensitive-data, not sensitive-data
    const report = auditApp(createApp({ authenticate: () => null }).register(createModule('/p').get('/', {
      access: 'authenticated',
      schema: { query: classify(typedSchema<{ email: string }>({ type: 'object' }), { email: 'pii' }) },
      tags: [tag],
      handler: noop,
    })));
    expect(report.findings.find((f) => f.rule === 'sensitive-data')).toMatchObject({ severity: 'note', accepted: 'a=b; c:d', acceptedScope: 'classes: pii' });
  });

  it('covers a finding whose every field matches the scope', () => {
    const tag = acceptAudit('public-sensitive-data', 'sign-up needs the e-mail', { classes: ['pii'], fields: ['body.email'] });
    const report = auditApp(signupApp([tag]));
    expect(sensitive(report)).toMatchObject({
      severity: 'note',
      accepted: 'sign-up needs the e-mail',
      acceptedScope: 'classes: pii; fields: body.email',
    });
    expect(shouldFail(report, 'warning')).toBe(true); // public-write / write-without-rate-limit remain
    expect(shouldFail(auditApp(signupApp([tag]), { disable: ['public-write', 'write-without-rate-limit'] }), 'warning')).toBe(false);
  });

  it('reopens at the original severity when the route gains a field outside the scope, and names it', () => {
    const tag = acceptAudit('public-sensitive-data', 'sign-up needs the e-mail', { classes: ['pii'], fields: ['body.email'] });
    const finding = sensitive(auditApp(signupApp([tag], { email: true, diagnosis: true })));
    expect(finding?.severity).toBe('error');
    expect(finding?.accepted).toBeUndefined();
    expect(finding?.message).toContain('handles body.diagnosis (health):');
    expect(finding?.message).toContain('covers only classes: pii; fields: body.email; the fields listed above are not covered');
  });

  it('adding a health field fails again with a classes-only scope of pii', () => {
    const tag = acceptAudit('public-sensitive-data', 'sign-up', { classes: ['pii'] });
    expect(sensitive(auditApp(signupApp([tag])))?.severity).toBe('note');
    const grown = sensitive(auditApp(signupApp([tag], { email: true, diagnosis: true })));
    expect(grown).toMatchObject({ severity: 'error' });
    expect(grown?.message).toContain('body.diagnosis (health)');
  });

  it('keeps a pii field of another name open when the scope names a field', () => {
    const tag = acceptAudit('public-sensitive-data', 'sign-up', { fields: ['body.email'] });
    const body = typedSchema<{ email: string; phone: string }>({ type: 'object' });
    const app = createApp({ authenticate: () => null }).register(createModule('/signup').post('/', {
      access: 'public',
      schema: { body: classify(body, { email: 'pii', phone: 'pii' }) },
      tags: [tag],
      handler: noop,
    }));
    expect(sensitive(auditApp(app))).toMatchObject({ severity: 'error' });
    expect(sensitive(auditApp(app))?.message).toContain('body.phone (pii)');
  });

  it('scopes response fields by status, as the report writes them', () => {
    const profile = classify(typedSchema<{ id: string; diagnosis: string }>({ type: 'object' }), { diagnosis: 'health' });
    const tag = acceptAudit('sensitive-data', 'clinic dashboard', { classes: ['health'], fields: ['response.200.diagnosis'] });
    const app = createApp({ authenticate: () => null }).register(createModule('/patients').get('/:id', {
      access: 'authenticated',
      schema: { params: typedSchema<{ id: string }>({ type: 'object' }), response: { 200: profile } },
      tags: [tag],
      handler: noop,
    }));
    const finding = auditApp(app).findings.find((f) => f.rule === 'sensitive-data');
    expect(finding).toMatchObject({ severity: 'note', acceptedScope: 'classes: health; fields: response.200.diagnosis' });
  });

  it('scopes sensitive-data-in-query to query fields', () => {
    const query = classify(typedSchema<{ email: string; code: string }>({ type: 'object' }), { email: 'pii' });
    const make = (tags: string[], schema: StandardSchemaV1 = query) => auditApp(createApp({ authenticate: () => null }).register(createModule('/q').get('/', {
      access: 'authenticated', schema: { query: schema }, tags, handler: noop,
    })));
    const tag = acceptAudit('sensitive-data-in-query', 'legacy client sends the e-mail', { classes: ['pii'], fields: ['query.email'] });
    expect(make([tag]).findings.find((f) => f.rule === 'sensitive-data-in-query')).toMatchObject({ severity: 'note' });
    const grown = classify(typedSchema<{ email: string; diagnosis: string }>({ type: 'object' }), { email: 'pii', diagnosis: 'health' });
    expect(make([tag], grown).findings.find((f) => f.rule === 'sensitive-data-in-query')).toMatchObject({ severity: 'error' });
  });

  it('is reported in the text output and in SARIF suppressions', () => {
    const tag = acceptAudit('public-sensitive-data', 'sign-up', { classes: ['pii'] });
    const report = auditApp(signupApp([tag]));
    expect(formatAuditText(report)).toContain('accepted: sign-up (scope: classes: pii)');
    const result = auditToSarif(report).runs[0]?.results.find((r) => r.ruleId === 'public-sensitive-data');
    expect(result?.suppressions).toEqual([{ kind: 'inSource', justification: 'sign-up (scope: classes: pii)' }]);
  });

  it('is serialised in the JSON report', () => {
    const report = auditApp(signupApp([acceptAudit('public-sensitive-data', 'sign-up', { classes: ['pii'] })]));
    expect(JSON.parse(JSON.stringify(report)).findings.find((f: AuditFinding) => f.rule === 'public-sensitive-data'))
      .toMatchObject({ accepted: 'sign-up', acceptedScope: 'classes: pii' });
  });

  it('ignores a hand-written tag whose scope is malformed, and says so', () => {
    for (const tag of ['audit-accept:public-sensitive-data;classes:secret=x', 'audit-accept:public-sensitive-data;klass:pii=x', 'audit-accept:public-sensitive-data;classes:pii', 'audit-accept:public-sensitive-data;classes:%E0%A4%A=x']) {
      const finding = sensitive(auditApp(signupApp([tag])));
      expect(finding?.severity).toBe('error');
      expect(finding?.message).toContain('acceptance ignored: its scope is not valid');
    }
  });

  it('ignores a scope on a rule that has no data fields', () => {
    const finding = auditApp(createApp({ authenticate: () => null }).register(createModule('/w').post('/', {
      access: 'public',
      tags: ['audit-accept:public-write;classes:pii=x'],
      handler: noop,
    }))).findings.find((f) => f.rule === 'public-write');
    expect(finding).toMatchObject({ severity: 'warning' });
    expect(finding?.message).toContain('acceptance ignored: its scope is not valid');
  });
});

describe('acceptAudit scope validation', () => {
  it('refuses a scope on a rule without data fields', () => {
    expect(() => acceptAudit('public-write', 'sign-in', { classes: ['pii'] })).toThrow("'public-write' takes no scope");
  });

  it('refuses an empty scope, an unknown class and a field path without a slot', () => {
    expect(() => acceptAudit('public-sensitive-data', 'x', {})).toThrow('scope for \'public-sensitive-data\' needs classes and/or fields');
    expect(() => acceptAudit('public-sensitive-data', 'x', { classes: [] })).toThrow('scope.classes is empty');
    expect(() => acceptAudit('public-sensitive-data', 'x', { classes: ['secret' as 'pii'] })).toThrow("takes 'pii' and 'health', not 'secret'");
    expect(() => acceptAudit('public-sensitive-data', 'x', { fields: ['email'] })).toThrow("e.g. 'body.email'");
    expect(() => acceptAudit('public-sensitive-data', 'x', { fields: [] })).toThrow('scope.fields is empty');
  });

  it('still requires a reason', () => {
    expect(() => acceptAudit('public-sensitive-data', ' ', { classes: ['pii'] })).toThrow('give the reason');
  });
});

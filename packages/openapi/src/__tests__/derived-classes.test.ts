import { toJsonSchema } from '@valibot/to-json-schema';
import { classify, createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { acceptAudit, auditApp, auditToSarif, formatAuditText, generateOpenApiDocument, shouldFail } from '../index.js';

const CLASSES = { email: 'pii', diagnosis: 'health' } as const;
const ZodPatient = classify(z.object({ id: z.string(), email: z.string(), diagnosis: z.string() }), CLASSES);
const ValibotPatient = classify(v.object({ id: v.string(), email: v.string(), diagnosis: v.string() }), CLASSES);

const converter = (schema: StandardSchemaV1) =>
  schema instanceof z.ZodType ? z.toJSONSchema(schema) : (toJsonSchema(schema as Parameters<typeof toJsonSchema>[0]) as Record<string, unknown>);

function clinic() {
  return createApp({ authenticate: () => ({ id: 'dr' }) }).register(
    createModule()
      .get('/zod', { access: 'authenticated', schema: { response: { 200: z.array(ZodPatient) } }, handler: () => [] })
      .get('/valibot', { access: 'authenticated', schema: { response: { 200: v.array(ValibotPatient) } }, handler: () => [] })
      .post('/zod', { access: 'public', schema: { body: ZodPatient.extend({ note: z.string() }).partial() }, handler: () => undefined })
      .post('/valibot', { access: 'public', schema: { body: v.object({ patient: v.pick(ValibotPatient, ['email']) }) }, handler: () => undefined }),
  );
}

type Json = { properties?: Record<string, Json>; items?: Json; 'x-data-class'?: string };
const responseSchema = (doc: ReturnType<typeof generateOpenApiDocument>, path: string): Json =>
  (doc.paths[path]?.get?.responses['200'] as { content: { 'application/json': { schema: Json } } }).content['application/json'].schema;
const bodySchema = (doc: ReturnType<typeof generateOpenApiDocument>, path: string): Json =>
  doc.paths[path]?.post?.requestBody?.content['application/json']?.schema as Json;

describe('derived schemas keep their data classes in tooling', () => {
  const doc = generateOpenApiDocument(clinic(), { schemaConverter: converter });

  it.each(['/zod', '/valibot'])('OpenAPI marks x-data-class through %s arrays', (path) => {
    const item = responseSchema(doc, path).items?.properties;
    expect(item?.['email']?.['x-data-class']).toBe('pii');
    expect(item?.['diagnosis']?.['x-data-class']).toBe('health');
    expect(item?.['id']).not.toHaveProperty('x-data-class');
  });

  it('OpenAPI marks x-data-class on extended, partial and picked bodies', () => {
    expect(bodySchema(doc, '/zod').properties?.['email']?.['x-data-class']).toBe('pii');
    expect(bodySchema(doc, '/valibot').properties?.['patient']?.properties?.['email']?.['x-data-class']).toBe('pii');
  });

  it('the audit sees the classes of derived bodies on public routes', () => {
    const errors = auditApp(clinic()).findings.filter((finding) => finding.rule === 'public-sensitive-data');
    expect(errors.map((finding) => `${finding.method} ${finding.path}`)).toEqual(['POST /zod', 'POST /valibot']);
    expect(errors[1]?.message).toContain('body.patient.email (pii)');
  });
});

describe('accepting an audit finding on a route', () => {
  const signUp = classify(z.object({ email: z.email(), password: z.string() }), { email: 'pii', password: 'secret' });
  const app = (tags: string[]) =>
    createApp().register(createModule().post('/signup', { access: 'public', tags, schema: { body: signUp }, handler: () => undefined }));

  it('turns the finding into a note that shows the reason', () => {
    const report = auditApp(app([acceptAudit('public-sensitive-data', 'sign-up receives the e-mail by design')]));
    const finding = report.findings.find((item) => item.rule === 'public-sensitive-data');
    expect(finding).toMatchObject({ severity: 'note', accepted: 'sign-up receives the e-mail by design' });
    expect(shouldFail(report, 'warning')).toBe(true); // write-without-rate-limit is still a warning
    expect(shouldFail(auditApp(app([acceptAudit('public-sensitive-data', 'by design')]), { disable: ['write-without-rate-limit', 'public-write'] }), 'warning')).toBe(false);
    expect(formatAuditText(report)).toContain('accepted: sign-up receives the e-mail by design');
    const sarif = auditToSarif(report).runs[0]?.results.find((result) => result.ruleId === 'public-sensitive-data');
    expect(sarif?.suppressions).toEqual([{ kind: 'inSource', justification: 'sign-up receives the e-mail by design' }]);
  });

  it('requires a reason', () => {
    expect(() => acceptAudit('public-sensitive-data', '  ')).toThrow('acceptAudit: give the reason');
    const report = auditApp(app(['audit-accept:public-sensitive-data']));
    const finding = report.findings.find((item) => item.rule === 'public-sensitive-data');
    expect(finding?.severity).toBe('error');
    expect(finding?.message).toContain('acceptance ignored: it has no reason');
  });

  it('does not accept other rules or other routes', () => {
    const report = auditApp(app([acceptAudit('id-without-owner', 'not this one')]));
    expect(report.findings.find((item) => item.rule === 'public-sensitive-data')?.severity).toBe('error');
  });
});

import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { acceptAudit, auditApp, auditToSarif, formatAuditText, shouldFail, snapshotContract } from '../index.js';
import type { AuditFinding } from '../index.js';
import { secureApp, signupSchema } from './fixtures.js';

function keys(findings: readonly AuditFinding[]): string[] {
  return findings.map((f) => `${f.severity} ${f.rule} ${f.method} ${f.path}`);
}

describe('auditApp', () => {
  const report = auditApp(secureApp());

  it('lists public routes, sensitive data, unthrottled writes and id routes without owner', () => {
    expect(keys(report.findings)).toEqual([
      'error public-sensitive-data POST /accounts',
      'warning public-write POST /accounts',
      'warning sensitive-data GET /notes/:id',
      'warning write-without-rate-limit DELETE /notes/:id',
      'warning write-without-rate-limit PUT /notes/:noteId/pin',
      'warning id-without-owner PUT /notes/:noteId/pin',
      'note public-route POST /accounts',
      'note response-not-shaped GET /notes',
      'note response-not-shaped DELETE /notes/:id',
      'note response-not-shaped PUT /notes/:noteId/pin',
      'note response-not-shaped GET /feed',
      'note public-route GET /feed',
    ]);
    expect(report.counts).toEqual({ error: 1, warning: 5, note: 6 });
    expect(report.routes).toBe(6);
  });

  it('explains each finding with the fix', () => {
    const write = report.findings.find((f) => f.rule === 'write-without-rate-limit');
    expect(write?.message).toMatch(/withTags\(.*'rate-limited'\)/);
    const sensitive = report.findings.find((f) => f.rule === 'public-sensitive-data');
    expect(sensitive?.message).toContain('body.email (pii)');
    expect(sensitive?.message).toContain('response 201: email (pii), profile.diagnosis (health)');
    expect(report.findings.find((f) => f.rule === 'id-without-owner')?.message).toMatch(/:noteId.*access: \{ owner/);
  });

  it('disables rules and accepts a custom rate-limit tag and id pattern', () => {
    const custom = auditApp(secureApp(), { disable: ['public-route', 'sensitive-data', 'public-sensitive-data'], rateLimitTag: 'throttled', idParam: /^nothing$/ });
    expect(keys(custom.findings)).toEqual([
      'warning public-write POST /accounts',
      'warning write-without-rate-limit POST /accounts',
      'warning write-without-rate-limit DELETE /notes/:id',
      'warning write-without-rate-limit PUT /notes/:noteId/pin',
      'note response-not-shaped GET /notes',
      'note response-not-shaped DELETE /notes/:id',
      'note response-not-shaped PUT /notes/:noteId/pin',
      'note response-not-shaped GET /feed',
    ]);
  });

  it('treats a named wildcard like a :param for id-without-owner', () => {
    const app = createApp({ authenticate: () => null }).register(createModule('/docs').get('/*docId', { access: 'authenticated', handler: () => ({}) }));
    expect(keys(auditApp(app).findings)).toEqual(['warning id-without-owner GET /docs/*docId', 'note response-not-shaped GET /docs/*docId']);
  });

  it('reports contract changes against a baseline', () => {
    const before = createApp().register(createModule('/a').access('public').get('/', { handler: () => ({}) }).get('/b', { handler: () => ({}) }));
    const after = createApp({ authenticate: () => null }).register(createModule('/a').get('/', { access: 'authenticated', handler: () => ({}) }));
    const audit = auditApp(after, { baseline: snapshotContract(before), disable: ['public-route'] });
    expect(keys(audit.findings)).toEqual([
      'error breaking-change GET /a',
      'error breaking-change GET /a/b',
      'note response-not-shaped GET /a',
    ]);
    expect(audit.findings[0]?.message).toContain('access-changed');
  });

  it('decides the exit status with --fail-on', () => {
    expect(shouldFail(report, 'error')).toBe(true);
    expect(shouldFail(auditApp(secureApp(), { disable: ['public-sensitive-data'] }), 'error')).toBe(false);
    expect(shouldFail(auditApp(secureApp(), { disable: ['public-sensitive-data'] }), 'warning')).toBe(true);
    expect(shouldFail(report, 'none')).toBe(false);
  });
});

describe('audit rules for query data and public writes', () => {
  it('reports pii in the query string even for protected routes', () => {
    const app = createApp({ authenticate: () => null }).register(
      createModule('/search').get('/', { access: 'authenticated', schema: { query: signupSchema }, handler: () => [] }),
    );
    const keys_ = keys(auditApp(app).findings);
    expect(keys_).toContain('error sensitive-data-in-query GET /search');
    expect(auditApp(app).findings.find((f) => f.rule === 'sensitive-data-in-query')?.message).toContain('query.email (pii)');
  });

  it('reports public state-changing routes and lets them be accepted with a reason', () => {
    const app = createApp({ authenticate: () => null }).register(
      createModule('/login').post('/', { access: 'public', handler: () => ({}) }),
    );
    expect(keys(auditApp(app).findings)).toContain('warning public-write POST /login');
  });

  it('accepts a public-write finding with acceptAudit as a note', () => {
    const app = createApp({ authenticate: () => null }).register(
      createModule('/login').post('/', { access: 'public', tags: [acceptAudit('public-write', 'sign-in endpoint')], handler: () => ({}) }),
    );
    const finding = auditApp(app).findings.find((f) => f.rule === 'public-write');
    expect(finding?.severity).toBe('note');
    expect(finding?.accepted).toBe('sign-in endpoint');
  });
});

describe('audit output formats', () => {
  const report = auditApp(secureApp());

  it('prints a text report with a summary line', () => {
    const text = formatAuditText(report);
    expect(text.split('\n')[0]).toMatch(/^ERROR +public-sensitive-data +POST \/accounts$/);
    expect(text.split('\n')[1]).toMatch(/^ +POST \/accounts is public and handles/);
    expect(text.split('\n').at(-1)).toBe('6 routes: 1 error, 5 warnings, 6 notes');
    expect(formatAuditText(auditApp(createApp()))).toBe('0 routes: no findings');
  });

  it('builds SARIF 2.1.0 with one rule per finding kind', () => {
    const sarif = auditToSarif(report, { uri: 'src/app.ts' });
    expect(sarif.version).toBe('2.1.0');
    const run = sarif.runs[0];
    expect(run?.tool.driver.name).toBe('tupik-audit');
    expect(run?.tool.driver.rules.map((r) => r.id)).toContain('write-without-rate-limit');
    expect(run?.results[0]).toMatchObject({
      ruleId: 'public-sensitive-data',
      level: 'error',
      locations: [{
        physicalLocation: { artifactLocation: { uri: 'src/app.ts' }, region: { startLine: 1 } },
        logicalLocations: [{ name: 'POST /accounts', kind: 'function' }],
      }],
    });
  });
});

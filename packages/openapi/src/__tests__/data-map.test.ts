import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { buildDataMap, defineSubjectRequests, formatDataMapMarkdown, parseDataMapConfig, SUBJECT_REQUEST_TAGS } from '../index.js';
import { secureApp } from './fixtures.js';

describe('buildDataMap', () => {
  it('lists, per route, the classified fields it receives and returns', () => {
    const map = buildDataMap(secureApp());
    expect(map.routes.map((r) => `${r.method} ${r.path}`)).toEqual(['POST /accounts', 'GET /notes/:id']);
    expect(map.routes[0]).toMatchObject({
      access: 'public',
      receives: { pii: ['body.email'], secret: ['body.password'] },
      returns: { 201: { pii: ['email'], health: ['profile.diagnosis'], secret: ['tokens.value'] } },
    });
    expect(map.unannotated).toEqual(['POST /accounts', 'GET /notes/:id']);
  });

  it('merges purpose and legal basis from the config (route entries override defaults)', () => {
    const config = parseDataMapConfig({
      defaults: { retention: '5 years' },
      routes: { 'POST /accounts': { purpose: 'Sign-up', legalBasis: 'LGPD art. 7, V (contract)' } },
    });
    const map = buildDataMap(secureApp(), config);
    expect(map.routes[0]).toMatchObject({ purpose: 'Sign-up', legalBasis: 'LGPD art. 7, V (contract)', retention: '5 years' });
    expect(map.unannotated).toEqual(['GET /notes/:id']);
  });

  it('rejects a malformed config and names the bad entry', () => {
    expect(() => parseDataMapConfig({ routes: { 'GET /x': { purpose: 1 } } })).toThrow(/routes\["GET \/x"\]\.purpose/);
    expect(() => parseDataMapConfig({ routes: { 'GET /x': {} }, extra: true })).toThrow(/unknown key "extra"/);
    expect(() => parseDataMapConfig([])).toThrow(/expected a JSON object/);
  });

  it('renders Markdown with one table row per route and the subject requests section', () => {
    const app = createApp({ authenticate: (ctx) => (ctx.req.headers.get('x-user') === null ? null : { id: 'u1' }) })
      .register(createModule('/a').get('/', { access: 'public', handler: () => ({}) }))
      .register(defineSubjectRequests({ export: () => ({ notes: [] }), erase: () => undefined }));
    const markdown = formatDataMapMarkdown(buildDataMap(secureApp()));
    expect(markdown).toContain('# Personal data map');
    expect(markdown).toContain('| POST /accounts | public | body.email (pii), body.password (secret) | 201: email (pii), profile.diagnosis (health), tokens.value (secret) | — | — |');
    expect(markdown).toContain('No subject request routes');
    const withRequests = formatDataMapMarkdown(buildDataMap(app));
    expect(withRequests).toContain('- Export: `GET /privacy/export`');
    expect(withRequests).toContain('- Erase: `DELETE /privacy/data`');
  });
});

describe('defineSubjectRequests', () => {
  const calls: string[] = [];
  const app = createApp({ authenticate: (ctx) => (ctx.req.headers.get('x-user') === null ? null : { id: ctx.req.headers.get('x-user') }) })
    .register(defineSubjectRequests({
      export: (subjectId) => ({ notes: [`note of ${subjectId}`] }),
      erase: (subjectId) => { calls.push(subjectId); },
    }));

  it('exports the data of the signed-in subject, never cached', async () => {
    const response = await app.fetch(new Request('http://x/privacy/export', { headers: { 'x-user': 'u1' } }));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ subjectId: 'u1', data: { notes: ['note of u1'] } });
  });

  it('erases the data of the signed-in subject', async () => {
    const response = await app.fetch(new Request('http://x/privacy/data', { method: 'DELETE', headers: { 'x-user': 'u2' } }));
    expect(response.status).toBe(202);
    expect(calls).toEqual(['u2']);
  });

  it('requires a principal (401) and is tagged for the data map', async () => {
    expect((await app.fetch(new Request('http://x/privacy/export'))).status).toBe(401);
    const tags = app.routes.map((r) => [...r.meta.tags]);
    expect(tags).toEqual([[SUBJECT_REQUEST_TAGS.export], [SUBJECT_REQUEST_TAGS.erase]]);
  });

  it('refuses a public access rule and accepts a custom prefix, access and subject', async () => {
    expect(() => defineSubjectRequests({ export: () => ({}), erase: () => undefined, access: 'public' as never })).toThrow(/public/);
    const admin = createApp({ authenticate: () => ({ id: 'admin', role: 'dpo' }) }).register(defineSubjectRequests({
      prefix: '/admin/subjects/:subjectId',
      access: (ctx) => (ctx.principal as { role?: string }).role === 'dpo',
      subjectId: (ctx) => ctx.params['subjectId'] ?? '',
      export: (subjectId) => ({ subjectId }),
      erase: () => undefined,
    }));
    const response = await admin.fetch(new Request('http://x/admin/subjects/u9/export'));
    expect(await response.json()).toMatchObject({ subjectId: 'u9' });
  });
});

describe('review fixes: subject access and data map keys', () => {
  it('refuses optional auth, which would let anonymous requests reach the subject routes', () => {
    expect(() => defineSubjectRequests({ export: () => ({}), erase: () => undefined, access: { auth: 'optional' } })).toThrow(/optional/);
  });

  it('rejects a routes key that is not "METHOD /path", so a typo cannot silently drop an annotation', () => {
    expect(() => parseDataMapConfig({ routes: { 'get /users': { purpose: 'x' } } })).toThrow(/"METHOD \/path"/);
    expect(() => parseDataMapConfig({ routes: { '/users': { purpose: 'x' } } })).toThrow(/"METHOD \/path"/);
    expect(parseDataMapConfig({ routes: { 'GET /users/:id': { purpose: 'x' } } }).routes).toEqual({ 'GET /users/:id': { purpose: 'x' } });
  });

  it('keeps every Markdown row on one line, whatever line breaks the config text carries', () => {
    const markdown = formatDataMapMarkdown(buildDataMap(secureApp(), { defaults: { purpose: 'a\rb\r\nc\nd', legalBasis: 'x|y' } }));
    const row = markdown.split('\n').find((line) => line.startsWith('| POST /accounts'));
    expect(row).toMatch(/\| a b c d \| x\\\|y \|$/);
    expect(markdown).not.toContain('\r');
  });

  it('escapes backslashes and pipes in Markdown table cells', () => {
    const cases: [string, string][] = [
      ['a\\b', 'a\\\\b'],
      ['a|b', 'a\\|b'],
      ['a\\|b', 'a\\\\\\|b'],
      ['a\\\\b', 'a\\\\\\\\b'],
      ['a\\\\|b', 'a\\\\\\\\\\|b'],
      ['a\\|b\nc\\\\d', 'a\\\\\\|b c\\\\\\\\d'],
    ];
    for (const [input, expected] of cases) {
      const markdown = formatDataMapMarkdown(buildDataMap(secureApp(), { defaults: { purpose: input } }));
      const row = markdown.split('\n').find((line) => line.startsWith('| POST /accounts')) ?? '';
      expect(row.endsWith(`| ${expected} | — |`), input).toBe(true);
    }
  });
});

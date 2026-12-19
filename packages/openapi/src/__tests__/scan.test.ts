import { describe, expect, it } from 'vitest';
import { auditApp } from '../audit.js';
import { buildScanReport, formatScanText, parseLintResult, scanToSarif } from '../scan.js';
import type { ScanDataMapSummary, ScanLintResult } from '../scan.js';
import { secureApp } from './fixtures.js';

const lintResult: ScanLintResult = {
  preset: 'security',
  target: '.',
  exitCode: 1,
  fileCount: 3,
  errorCount: 1,
  warningCount: 1,
  diagnostics: [
    { ruleId: 'tupik/no-unescaped-html', severity: 'error', message: 'html() with request data', file: 'src/app.ts', line: 4, column: 2, endLine: 4, endColumn: 20 },
    { ruleId: 'tupik/no-weak-crypto', severity: 'warning', message: 'md5 is weak', file: 'src/util.ts', line: 9, column: 1, endLine: 9, endColumn: 12 },
  ],
};

const dataMap: ScanDataMapSummary = { config: 'privacy.json', routes: 6, unannotated: ['GET /notes/:id'], unmatchedConfig: [] };

function reportWith(overrides: { failOn?: 'error' | 'warning' | 'note' | 'none'; lint?: ScanLintResult; dataMap?: ScanDataMapSummary | null } = {}) {
  return buildScanReport({
    module: './app.mjs',
    preset: 'security',
    failOn: overrides.failOn ?? 'error',
    audit: auditApp(secureApp()),
    lint: overrides.lint ?? lintResult,
    dataMap: overrides.dataMap === undefined ? dataMap : overrides.dataMap,
  });
}

describe('buildScanReport', () => {
  it('normalizes audit, lint and data-map findings and counts them', () => {
    const report = reportWith();
    expect(report.version).toBe(1);
    expect(report.tools).toEqual({ audit: 'ran', lint: 'ran', dataMap: 'ran' });
    expect(report.findings.some((f) => f.source === 'audit' && f.rule === 'public-sensitive-data')).toBe(true);
    expect(report.findings.some((f) => f.source === 'lint' && f.rule === 'tupik/no-unescaped-html' && f.file === 'src/app.ts')).toBe(true);
    expect(report.findings.some((f) => f.source === 'data-map' && f.rule === 'data-map/missing-legal-basis' && f.method === 'GET' && f.path === '/notes/:id')).toBe(true);
    expect(report.counts).toEqual({
      error: 3, // public-sensitive-data, lint error, data-map error
      warning: 6, // 5 audit warnings + 1 lint warning
      note: 2,
    });
    expect(report.status).toBe('fail');
  });

  it('marks an empty data map as skipped and respects --fail-on', () => {
    const cleanLint: ScanLintResult = { ...lintResult, exitCode: 0, errorCount: 0, warningCount: 0, diagnostics: [] };
    const report = reportWith({ failOn: 'note', dataMap: null, lint: cleanLint });
    expect(report.tools.dataMap).toBe('skipped');
    expect(report.status).toBe('fail'); // findings at note still fail with --fail-on note
    const none = reportWith({ failOn: 'none', dataMap: null, lint: cleanLint });
    expect(none.status).toBe('pass');
    const errorsOnly = buildScanReport({ module: './app.mjs', preset: 'security', failOn: 'error', audit: auditApp(secureApp()), lint: cleanLint, dataMap: null });
    expect(errorsOnly.findings.filter((f) => f.severity === 'error')).toHaveLength(1);
  });
});

describe('parseLintResult', () => {
  it('parses a lint JSON report into the scan shape', () => {
    const parsed = parseLintResult(JSON.stringify(lintResult), { preset: 'security', target: 'src', exitCode: 1 });
    expect(parsed).toMatchObject({ preset: 'security', target: 'src', exitCode: 1, fileCount: 3 });
    expect(parsed.diagnostics).toHaveLength(2);
    expect(parsed.diagnostics[0]).toMatchObject({ ruleId: 'tupik/no-unescaped-html', file: 'src/app.ts', line: 4 });
  });

  it('rejects invalid JSON and malformed reports', () => {
    const meta = { preset: 'security' as const, target: '.', exitCode: 0 };
    expect(() => parseLintResult('not json', meta)).toThrow(/tupik scan: tupik-lint returned invalid JSON/);
    expect(() => parseLintResult('{}', meta)).toThrow(/missing diagnostics/);
    expect(() => parseLintResult(JSON.stringify({ diagnostics: [], fileCount: 1, errorCount: 0 }), meta)).toThrow(/warningCount/);
    expect(() => parseLintResult(JSON.stringify({ diagnostics: [{ ruleId: 'x' }], fileCount: 1, errorCount: 0, warningCount: 0 }), meta)).toThrow(/diagnostics\[0\]/);
    expect(() => parseLintResult(JSON.stringify({ diagnostics: [7], fileCount: 1, errorCount: 0, warningCount: 0 }), meta)).toThrow(/diagnostics\[0\]/);
  });
});

describe('formatScanText', () => {
  it('prints tool headers, findings and the verdict', () => {
    const text = formatScanText(reportWith());
    expect(text).toContain('tupik scan: ./app.mjs (preset security, fail-on error)');
    expect(text).toMatch(/^audit: 6 routes: 1 error, 5 warnings, 2 notes$/m);
    expect(text).toMatch(/^lint: 3 files: 1 error, 1 warning$/m);
    expect(text).toMatch(/^data-map: 6 routes: 1 route without legal basis$/m);
    expect(text).toMatch(/^ERROR +audit +public-sensitive-data +POST \/accounts$/m);
    expect(text).toMatch(/^ERROR +lint +tupik\/no-unescaped-html +src\/app\.ts:4:2$/m);
    expect(text).toMatch(/^ERROR +data-map +data-map\/missing-legal-basis +GET \/notes\/:id$/m);
    expect(text.split('\n').at(-1)).toBe('scan: 11 findings: 3 errors, 6 warnings, 2 notes (FAIL)');
  });

  it('explains skipped data map and prints no findings', () => {
    const clean = buildScanReport({
      module: './app.mjs',
      preset: 'security',
      failOn: 'error',
      audit: { routes: 0, findings: [], counts: { error: 0, warning: 0, note: 0 } },
      lint: { preset: 'security', target: '.', exitCode: 0, fileCount: 1, errorCount: 0, warningCount: 0, diagnostics: [] },
      dataMap: null,
    });
    const text = formatScanText(clean);
    expect(text).toContain('data-map: skipped (pass --data-map-config <file>)');
    expect(text.split('\n').at(-1)).toBe('scan: no findings (PASS)');
  });

  it('prints accepted findings, a route without a method prefix and sparse lint locations', () => {
    const audit = {
      routes: 1,
      counts: { error: 0, warning: 0, note: 1 },
      findings: [{ rule: 'public-write' as const, severity: 'note' as const, method: 'POST', path: '/login', message: 'accepted note', accepted: 'sign-in' }],
    };
    const report = buildScanReport({
      module: './app.mjs',
      preset: 'security',
      failOn: 'error',
      audit,
      lint: { preset: 'security', target: '.', exitCode: 0, fileCount: 1, errorCount: 0, warningCount: 0, diagnostics: [] },
      dataMap: { config: 'privacy.json', routes: 1, unannotated: ['orphan'], unmatchedConfig: [] },
    });
    expect(report.findings.find((finding) => finding.source === 'data-map')).toMatchObject({ method: 'GET', path: 'orphan' });
    const text = formatScanText({
      ...report,
      findings: [
        ...report.findings,
        { source: 'lint', rule: 'tupik/x', severity: 'warning', message: 'sparse' },
      ],
    });
    expect(text).toContain('accepted: sign-in');
    expect(text).toMatch(/WARNING +lint +tupik\/x +:0:0/);
    expect(text).toMatch(/ERROR +data-map +data-map\/missing-legal-basis +GET orphan/);
  });
});

describe('scanToSarif', () => {
  it('merges audit, lint and data-map runs into one SARIF log', () => {
    const sarif = scanToSarif(reportWith(), { uri: 'app.mjs' });
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs.map((run) => run.tool.driver.name)).toEqual(['tupik-audit', 'tupik-lint', 'tupik-data-map']);
    const lintRun = sarif.runs[1];
    expect(lintRun?.tool.driver.rules.map((rule) => rule.id)).toEqual(['tupik/no-unescaped-html', 'tupik/no-weak-crypto']);
    expect(lintRun?.results[0]).toMatchObject({
      ruleId: 'tupik/no-unescaped-html',
      level: 'error',
      locations: [{ physicalLocation: { artifactLocation: { uri: 'src/app.ts' }, region: { startLine: 4, startColumn: 2, endLine: 4, endColumn: 20 } } }],
    });
    const mapRun = sarif.runs[2];
    expect(mapRun?.results[0]).toMatchObject({ ruleId: 'data-map/missing-legal-basis', level: 'error' });
    expect(mapRun?.results[0]?.locations[0]).toMatchObject({ physicalLocation: { artifactLocation: { uri: 'privacy.json' } }, logicalLocations: [{ name: 'GET /notes/:id' }] });
  });

  it('omits the data-map run when it was skipped', () => {
    const sarif = scanToSarif(reportWith({ dataMap: null }));
    expect(sarif.runs.map((run) => run.tool.driver.name)).toEqual(['tupik-audit', 'tupik-lint']);
  });

  it('keeps a sparse data-map finding valid in SARIF', () => {
    const base = reportWith();
    const sarif = scanToSarif({
      ...base,
      findings: [{ source: 'data-map', rule: 'data-map/missing-legal-basis', severity: 'error', message: 'orphan' }],
    });
    const run = sarif.runs.find((entry) => entry.tool.driver.name === 'tupik-data-map');
    expect(run?.results[0]?.locations[0]).toMatchObject({
      physicalLocation: { artifactLocation: { uri: 'privacy.json' } },
      logicalLocations: [{ name: '' }],
    });
  });
});

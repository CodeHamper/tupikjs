import { auditToSarif, hasWeakenings } from './audit.js';
import type { AuditFailOn, AuditReport, AuditSeverity } from './audit.js';

/** Preset handed to `tupik-lint` by `tupik scan` (`security` by default). */
export type ScanPreset = 'recommended' | 'security' | 'strict';

export type ScanSource = 'audit' | 'lint' | 'data-map';

export interface ScanLintDiagnostic {
  readonly ruleId: string;
  readonly severity: 'error' | 'warning';
  readonly message: string;
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly endLine: number;
  readonly endColumn: number;
}

/** The `tupik-lint --format json` result as `tupik scan` consumes it. */
export interface ScanLintResult {
  readonly preset: ScanPreset;
  readonly target: string;
  readonly exitCode: number;
  readonly fileCount: number;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly diagnostics: readonly ScanLintDiagnostic[];
}

/** Summary of the personal data map checked with `--data-map-config`. */
export interface ScanDataMapSummary {
  readonly config: string;
  readonly routes: number;
  readonly unannotated: readonly string[];
  readonly unmatchedConfig: readonly string[];
}

/** One finding in the scan report, normalized across audit, lint and data map. */
export interface ScanFinding {
  readonly source: ScanSource;
  readonly rule: string;
  readonly severity: AuditSeverity;
  readonly message: string;
  readonly method?: string;
  readonly path?: string;
  readonly file?: string;
  readonly line?: number;
  readonly column?: number;
  readonly endLine?: number;
  readonly endColumn?: number;
  readonly accepted?: string;
}

export interface ScanCounts {
  readonly error: number;
  readonly warning: number;
  readonly note: number;
}

export interface ScanReport {
  readonly version: 1;
  readonly module: string;
  readonly preset: ScanPreset;
  readonly failOn: AuditFailOn;
  readonly status: 'pass' | 'fail';
  readonly counts: ScanCounts;
  readonly tools: {
    readonly audit: 'ran';
    readonly lint: 'ran';
    readonly dataMap: 'ran' | 'skipped';
  };
  readonly findings: readonly ScanFinding[];
  readonly audit: AuditReport;
  readonly lint: ScanLintResult;
  readonly dataMap: ScanDataMapSummary | null;
}

const SEVERITY_ORDER: readonly AuditSeverity[] = ['error', 'warning', 'note'];
const SOURCE_ORDER: readonly ScanSource[] = ['audit', 'lint', 'data-map'];
const DATA_MAP_RULE = 'data-map/missing-legal-basis';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function lintError(detail: string): Error {
  return new Error(`tupik scan: tupik-lint returned ${detail}`);
}

/**
 * Reads and validates the `tupik-lint --format json` output. Invalid JSON or
 * an unexpected shape is an error (exit 3), never a clean scan.
 */
export function parseLintResult(output: string, meta: { readonly preset: ScanPreset; readonly target: string; readonly exitCode: number }): ScanLintResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(output);
  } catch {
    throw lintError('invalid JSON');
  }
  if (!isRecord(parsed) || !Array.isArray(parsed['diagnostics'])) throw lintError('an invalid JSON report (missing diagnostics)');
  const counts = ['fileCount', 'errorCount', 'warningCount'] as const;
  for (const key of counts) {
    if (!finiteNumber(parsed[key])) throw lintError(`an invalid JSON report (${key})`);
  }
  const diagnostics: ScanLintDiagnostic[] = parsed['diagnostics'].map((entry, index) => {
    if (!isRecord(entry)) throw lintError(`an invalid JSON report (diagnostics[${index}])`);
    const { ruleId, severity, message, file, line, column, endLine, endColumn } = entry;
    if (
      typeof ruleId !== 'string' ||
      (severity !== 'error' && severity !== 'warning') ||
      typeof message !== 'string' ||
      typeof file !== 'string' ||
      !finiteNumber(line) ||
      !finiteNumber(column) ||
      !finiteNumber(endLine) ||
      !finiteNumber(endColumn)
    ) {
      throw lintError(`an invalid JSON report (diagnostics[${index}])`);
    }
    return { ruleId, severity, message, file, line, column, endLine, endColumn };
  });
  return {
    preset: meta.preset,
    target: meta.target,
    exitCode: meta.exitCode,
    fileCount: parsed['fileCount'] as number,
    errorCount: parsed['errorCount'] as number,
    warningCount: parsed['warningCount'] as number,
    diagnostics,
  };
}

function routeOf(entry: string): { readonly method: string; readonly path: string } {
  const space = entry.indexOf(' ');
  if (space === -1) return { method: 'GET', path: entry };
  return { method: entry.slice(0, space), path: entry.slice(space + 1) };
}

function auditFinding(finding: AuditReport['findings'][number]): ScanFinding {
  return {
    source: 'audit',
    rule: finding.rule,
    severity: finding.severity,
    message: finding.message,
    method: finding.method,
    path: finding.path,
    ...(finding.accepted === undefined ? {} : { accepted: finding.accepted }),
  };
}

function lintFinding(diagnostic: ScanLintDiagnostic): ScanFinding {
  return {
    source: 'lint',
    rule: diagnostic.ruleId,
    severity: diagnostic.severity,
    message: diagnostic.message,
    file: diagnostic.file,
    line: diagnostic.line,
    column: diagnostic.column,
    endLine: diagnostic.endLine,
    endColumn: diagnostic.endColumn,
  };
}

function dataMapFinding(entry: string): ScanFinding {
  const { method, path } = routeOf(entry);
  return {
    source: 'data-map',
    rule: DATA_MAP_RULE,
    severity: 'error',
    message: `${method} ${path} handles personal data without purpose or legal basis in the data map config: add both under routes["${method} ${path}"] (tupik data-map --config <file>)`,
    method,
    path,
  };
}

function shouldFailOn(findings: readonly ScanFinding[], failOn: AuditFailOn): boolean {
  if (failOn === 'none') return false;
  const threshold = SEVERITY_ORDER.indexOf(failOn);
  return findings.some((finding) => SEVERITY_ORDER.indexOf(finding.severity) <= threshold);
}

/** Builds the unified scan report from the three tool results. */
export function buildScanReport(input: {
  readonly module: string;
  readonly preset: ScanPreset;
  readonly failOn: AuditFailOn;
  /** Fail when the audit has a `security-weakened` finding, whatever `failOn` says. */
  readonly failOnWeakening?: boolean;
  readonly audit: AuditReport;
  readonly lint: ScanLintResult;
  readonly dataMap: ScanDataMapSummary | null;
}): ScanReport {
  const collected: (ScanFinding & { readonly order: number })[] = [];
  let order = 0;
  for (const finding of input.audit.findings) collected.push({ ...auditFinding(finding), order: order++ });
  for (const diagnostic of input.lint.diagnostics) collected.push({ ...lintFinding(diagnostic), order: order++ });
  for (const entry of input.dataMap?.unannotated ?? []) collected.push({ ...dataMapFinding(entry), order: order++ });
  const findings = collected
    .sort((a, b) =>
      SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) ||
      SOURCE_ORDER.indexOf(a.source) - SOURCE_ORDER.indexOf(b.source) ||
      a.order - b.order,
    )
    .map(({ order: _order, ...finding }) => finding);
  const counts = { error: 0, warning: 0, note: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  const failed = shouldFailOn(findings, input.failOn) || (input.failOnWeakening === true && hasWeakenings(input.audit));
  return {
    version: 1,
    module: input.module,
    preset: input.preset,
    failOn: input.failOn,
    status: failed ? 'fail' : 'pass',
    counts,
    tools: { audit: 'ran', lint: 'ran', dataMap: input.dataMap === null ? 'skipped' : 'ran' },
    findings,
    audit: input.audit,
    lint: input.lint,
    dataMap: input.dataMap,
  };
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function countsText(counts: ScanCounts): string {
  const total = counts.error + counts.warning + counts.note;
  return total === 0 ? 'no findings' : [plural(counts.error, 'error'), plural(counts.warning, 'warning'), plural(counts.note, 'note')].join(', ');
}

function findingLocation(finding: ScanFinding): string {
  if (finding.source === 'lint') return `${finding.file ?? ''}:${finding.line ?? 0}:${finding.column ?? 0}`;
  return `${finding.method ?? ''} ${finding.path ?? ''}`.trim();
}

/** Human-readable unified report: one header per tool, one block per finding and a verdict line. */
export function formatScanText(report: ScanReport): string {
  const lines: string[] = [
    `tupik scan: ${report.module} (preset ${report.preset}, fail-on ${report.failOn})`,
    `audit: ${plural(report.audit.routes, 'route')}: ${countsText(report.audit.counts)}`,
    `lint: ${plural(report.lint.fileCount, 'file')}: ${plural(report.lint.errorCount, 'error')}, ${plural(report.lint.warningCount, 'warning')}`,
    report.dataMap === null
      ? 'data-map: skipped (pass --data-map-config <file>)'
      : `data-map: ${plural(report.dataMap.routes, 'route')}: ${plural(report.dataMap.unannotated.length, 'route')} without legal basis`,
  ];
  if (report.findings.length > 0) {
    const ruleWidth = Math.max(...report.findings.map((finding) => finding.rule.length)) + 2;
    for (const finding of report.findings) {
      lines.push(`${finding.severity.toUpperCase().padEnd(9)}${finding.source.padEnd(9)}${finding.rule.padEnd(ruleWidth)}${findingLocation(finding)}`);
      lines.push(`${' '.repeat(9)}${finding.message}`);
      if (finding.accepted !== undefined) lines.push(`${' '.repeat(9)}accepted: ${finding.accepted}`);
    }
  }
  lines.push(report.findings.length === 0
    ? `scan: no findings (${report.status.toUpperCase()})`
    : `scan: ${plural(report.findings.length, 'finding')}: ${countsText(report.counts)} (${report.status.toUpperCase()})`);
  return lines.join('\n');
}

export interface ScanSarifRule {
  readonly id: string;
  readonly shortDescription: { readonly text: string };
  readonly defaultConfiguration: { readonly level: string };
}

export interface ScanSarifResult {
  readonly ruleId: string;
  readonly level: string;
  readonly message: { readonly text: string };
  readonly locations: readonly unknown[];
  readonly suppressions?: readonly { readonly kind: 'inSource'; readonly justification: string }[];
}

export interface ScanSarifRun {
  readonly tool: { readonly driver: { readonly name: string; readonly informationUri: string; readonly rules: readonly ScanSarifRule[] } };
  readonly results: readonly ScanSarifResult[];
}

export interface ScanSarifLog {
  readonly version: '2.1.0';
  readonly $schema: string;
  readonly runs: readonly ScanSarifRun[];
}

const SARIF_SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';
const LINT_INFO = 'https://github.com/CodeHamper/tupikjs/tree/main/packages/lint';
const OPENAPI_INFO = 'https://github.com/CodeHamper/tupikjs/tree/main/packages/openapi#readme';

/** One SARIF 2.1.0 log with a run per tool (audit, lint and, when run, data map). */
export function scanToSarif(report: ScanReport, options: { readonly uri?: string } = {}): ScanSarifLog {
  const runs: ScanSarifRun[] = [];
  const auditRuns: readonly ScanSarifRun[] = auditToSarif(report.audit, { uri: options.uri ?? report.module }).runs;
  runs.push(...auditRuns);

  const lintIds = [...new Set(report.lint.diagnostics.map((diagnostic) => diagnostic.ruleId))].sort();
  const lintRules: ScanSarifRule[] = lintIds.map((id) => ({
    id,
    shortDescription: { text: id },
    defaultConfiguration: { level: report.lint.diagnostics.some((diagnostic) => diagnostic.ruleId === id && diagnostic.severity === 'error') ? 'error' : 'warning' },
  }));
  runs.push({
    tool: { driver: { name: 'tupik-lint', informationUri: LINT_INFO, rules: lintRules } },
    results: report.lint.diagnostics.map((diagnostic) => ({
      ruleId: diagnostic.ruleId,
      level: diagnostic.severity,
      message: { text: diagnostic.message },
      locations: [{
        physicalLocation: {
          artifactLocation: { uri: diagnostic.file },
          region: {
            startLine: diagnostic.line,
            startColumn: diagnostic.column,
            endLine: diagnostic.endLine,
            endColumn: diagnostic.endColumn,
          },
        },
      }],
    })),
  });

  const dataMap = report.dataMap;
  const dataMapFindings = report.findings.filter((finding) => finding.source === 'data-map');
  if (dataMap !== null && dataMapFindings.length > 0) {
    runs.push({
      tool: { driver: { name: 'tupik-data-map', informationUri: OPENAPI_INFO, rules: [{ id: DATA_MAP_RULE, shortDescription: { text: 'A route handles personal data without purpose or legal basis in the data map config.' }, defaultConfiguration: { level: 'error' } }] } },
      results: dataMapFindings.map((finding) => ({
        ruleId: DATA_MAP_RULE,
        level: 'error',
        message: { text: finding.message },
        locations: [{
          physicalLocation: { artifactLocation: { uri: dataMap.config }, region: { startLine: 1 } },
          logicalLocations: [{ name: `${finding.method ?? ''} ${finding.path ?? ''}`.trim(), kind: 'function' }],
        }],
      })),
    });
  }
  return { version: '2.1.0', $schema: SARIF_SCHEMA, runs };
}

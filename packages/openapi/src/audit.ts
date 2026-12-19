import type { ClassPaths, DataClass, RouteMeta } from '@tupik/core';
import { diffContracts, snapshotContract } from './contract.js';
import type { ContractAppLike, ContractChange, ContractSnapshot } from './contract.js';
import type { SchemaConverter } from './schema-json.js';

export type AuditSeverity = 'error' | 'warning' | 'note';
/** `none` never fails; otherwise the lowest severity that fails the run. */
export type AuditFailOn = AuditSeverity | 'none';

export type AuditRuleId =
  | 'public-sensitive-data'
  | 'sensitive-data-in-query'
  | 'sensitive-data'
  | 'public-write'
  | 'write-without-rate-limit'
  | 'id-without-owner'
  | 'public-route'
  | 'breaking-change'
  | 'contract-warning';

export interface AuditRule {
  readonly severity: AuditSeverity;
  readonly description: string;
}

/** Every rule, its default severity and what it checks (also the SARIF rule table). */
export const AUDIT_RULES: Readonly<Record<AuditRuleId, AuditRule>> = {
  'public-sensitive-data': { severity: 'error', description: 'A public route receives or returns pii/health data.' },
  'sensitive-data-in-query': { severity: 'error', description: 'A route receives pii/health data in the query string (URLs, logs and browser history).' },
  'sensitive-data': { severity: 'warning', description: 'A route receives or returns pii/health data (LGPD/GDPR inventory).' },
  'public-write': { severity: 'warning', description: 'A public POST/PUT/PATCH/DELETE route changes state without requiring a principal.' },
  'write-without-rate-limit': { severity: 'warning', description: 'A POST/PUT/PATCH/DELETE route has no rate-limit middleware.' },
  'id-without-owner': { severity: 'warning', description: 'A route with an id parameter has no owner rule nor policy (BOLA risk).' },
  'public-route': { severity: 'note', description: 'The route is public: anyone may call it.' },
  'breaking-change': { severity: 'error', description: 'The route contract changed in a way that breaks clients.' },
  'contract-warning': { severity: 'warning', description: 'The route contract changed in a way clients or reviewers should notice.' },
};

const SEVERITY_ORDER: readonly AuditSeverity[] = ['error', 'warning', 'note'];
const RULE_ORDER = Object.keys(AUDIT_RULES) as AuditRuleId[];
const WRITE_METHODS: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SENSITIVE: readonly DataClass[] = ['pii', 'health'];

export interface AuditFinding {
  readonly rule: AuditRuleId;
  readonly severity: AuditSeverity;
  readonly method: string;
  readonly path: string;
  readonly message: string;
  /** Reason the route gave with `acceptAudit` (the finding is then a `note`). */
  readonly accepted?: string;
}

const ACCEPT_PREFIX = 'audit-accept:';

/**
 * Route tag that accepts one audit finding on purpose, with the reason the
 * report shows: `tags: [acceptAudit('public-sensitive-data', 'sign-up receives the e-mail')]`.
 * The finding stays in the report as a `note` (SARIF: suppressed in source).
 */
export function acceptAudit(rule: AuditRuleId, reason: string): string {
  if (reason.trim() === '') throw new TypeError(`acceptAudit: give the reason for accepting '${rule}'`);
  return `${ACCEPT_PREFIX}${rule}=${reason.trim()}`;
}

/** `{ accepted }` with the route's reason, `{ ignored }` for an acceptance without one, `{}` when none. */
function acceptanceOf(tags: ReadonlySet<string>, rule: AuditRuleId): { accepted?: string; ignored?: true } {
  for (const tag of tags) {
    if (!tag.startsWith(ACCEPT_PREFIX + rule)) continue;
    const rest = tag.slice(ACCEPT_PREFIX.length + rule.length);
    const reason = rest.startsWith('=') ? rest.slice(1).trim() : '';
    if (rest === '' || rest.startsWith('=')) return reason === '' ? { ignored: true } : { accepted: reason };
  }
  return {};
}

export interface AuditReport {
  readonly routes: number;
  readonly findings: readonly AuditFinding[];
  readonly counts: Readonly<Record<AuditSeverity, number>>;
}

export interface AuditOptions {
  /** Previous contract snapshot: breaking changes are errors, contract warnings are warnings. */
  readonly baseline?: ContractSnapshot;
  /** Tag a rate-limit middleware adds to `meta.tags`. Default `'rate-limited'`. */
  readonly rateLimitTag?: string;
  /** Path parameter names treated as record ids. Default: `id`, `*Id`, `*_id`. */
  readonly idParam?: RegExp;
  readonly disable?: readonly AuditRuleId[];
  /** Used for required body fields when comparing with `baseline`. */
  readonly schemaConverter?: SchemaConverter;
}

type AuditRoute = ContractAppLike['routes'][number] & { readonly meta?: RouteMeta | undefined };
type Check = (route: AuditRoute & { readonly meta: RouteMeta }, options: ResolvedOptions) => readonly [AuditRuleId, string][];

interface ResolvedOptions {
  readonly rateLimitTag: string;
  readonly idParam: RegExp;
}

const DEFAULT_ID_PARAM = /^(id|.+Id|.+_id)$/;

function label(route: { readonly method: string; readonly path: string }): string {
  return `${route.method} ${route.path}`;
}

function sensitivePaths(paths: ClassPaths | undefined, prefix: string): string[] {
  return SENSITIVE.flatMap((dataClass) => (paths?.[dataClass] ?? []).map((path) => `${prefix}${path} (${dataClass})`));
}

/** `body.email (pii); response 200: profile.diagnosis (health)` or `''`. */
export function describeSensitiveData(meta: RouteMeta): string {
  const classes = meta.dataClasses;
  const inputs = (['body', 'query', 'params', 'headers'] as const).flatMap((slot) => sensitivePaths(classes[slot], `${slot}.`));
  const outputs = Object.entries(classes.response ?? {})
    .map(([status, paths]) => [status, sensitivePaths(paths, '')] as const)
    .filter(([, list]) => list.length > 0)
    .map(([status, list]) => `response ${status}: ${list.join(', ')}`);
  return [...(inputs.length > 0 ? [inputs.join(', ')] : []), ...outputs].join('; ');
}

/** Named `:param` and `*wildcard` segments whose name matches `pattern`. */
function idParams(path: string, pattern: RegExp): string[] {
  return path.split('/').filter((segment) => (segment.startsWith(':') || segment.startsWith('*')) && pattern.test(segment.slice(1)));
}

/** Route checks in rule order; each yields `[rule, message]` pairs. */
const CHECKS: readonly Check[] = [
  (route) => {
    const data = describeSensitiveData(route.meta);
    if (data === '') return [];
    const findings: [AuditRuleId, string][] = [];
    if (route.meta.access === 'public') {
      findings.push(['public-sensitive-data', `${label(route)} is public and handles ${data}: require a principal (access: 'authenticated', owner or a policy) or stop sending the data`]);
    } else {
      findings.push(['sensitive-data', `${label(route)} handles ${data}: record its purpose and legal basis in the data map (tupik data-map --config)`]);
    }
    return findings;
  },
  (route) => {
    const query = sensitivePaths(route.meta.dataClasses.query, 'query.');
    return query.length === 0
      ? []
      : [['sensitive-data-in-query', `${label(route)} receives ${query.join(', ')} in the query string: query values reach URLs, logs and browser history; send personal data in the request body of a protected route or accept with acceptAudit('sensitive-data-in-query', '<reason>')`]];
  },
  (route) => (
    route.meta.access === 'public' && WRITE_METHODS.has(route.method)
      ? [['public-write', `${label(route)} is public and changes state: require a principal, or accept with acceptAudit('public-write', '<reason>') for sign-in, sign-up or webhooks`]]
      : []
  ),
  (route, options) =>
    WRITE_METHODS.has(route.method) && !route.meta.tags.has(options.rateLimitTag)
      ? [['write-without-rate-limit', `${label(route)} writes without rate limiting: add a rate limit middleware tagged '${options.rateLimitTag}' (withTags(rateLimit(...), '${options.rateLimitTag}'))`]]
      : [],
  (route, options) => {
    if (route.meta.access === 'owner' || route.meta.access === 'policy') return [];
    const params = idParams(route.path, options.idParam);
    return params.length === 0
      ? []
      : [['id-without-owner', `${label(route)} reads ${params.join(', ')} without checking who owns the record: use access: { owner: (ctx) => <owner id of the record> } or a policy`]];
  },
  (route) => (route.meta.access === 'public' ? [['public-route', `${label(route)} is public: anyone may call it`]] : []),
];

function contractFinding(change: ContractChange): AuditFinding | undefined {
  if (change.severity === 'compatible') return undefined;
  const rule: AuditRuleId = change.severity === 'breaking' ? 'breaking-change' : 'contract-warning';
  const detail = change.detail === undefined ? '' : ` (${change.detail})`;
  return { rule, severity: AUDIT_RULES[rule].severity, method: change.method, path: change.path, message: `${change.kind}${detail}` };
}

/** Security audit of an app's route metadata (and of its contract against `baseline`). */
export function auditApp(app: ContractAppLike, options: AuditOptions = {}): AuditReport {
  const resolved: ResolvedOptions = { rateLimitTag: options.rateLimitTag ?? 'rate-limited', idParam: options.idParam ?? DEFAULT_ID_PARAM };
  const disabled = new Set(options.disable ?? []);
  const findings: (AuditFinding & { readonly order: number })[] = [];
  const routes = app.routes as readonly AuditRoute[];

  routes.forEach((route, order) => {
    const meta = route.meta;
    if (meta === undefined) return;
    for (const check of CHECKS) {
      for (const [rule, message] of check({ ...route, meta }, resolved)) {
        const { accepted, ignored } = acceptanceOf(meta.tags, rule);
        const base = { rule, method: route.method, path: route.path, order };
        findings.push(accepted === undefined
          ? { ...base, severity: AUDIT_RULES[rule].severity, message: ignored ? `${message} (acceptance ignored: it has no reason; use acceptAudit(rule, reason))` : message }
          : { ...base, severity: 'note', message, accepted });
      }
    }
  });
  if (options.baseline !== undefined) {
    const current = options.schemaConverter === undefined ? snapshotContract(app) : snapshotContract(app, { schemaConverter: options.schemaConverter });
    diffContracts(options.baseline, current).forEach((change, index) => {
      const finding = contractFinding(change);
      if (finding !== undefined) findings.push({ ...finding, order: routes.length + index });
    });
  }

  const kept = findings
    .filter((finding) => !disabled.has(finding.rule))
    .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || a.order - b.order || RULE_ORDER.indexOf(a.rule) - RULE_ORDER.indexOf(b.rule))
    .map(({ order: _order, ...finding }) => finding);
  const counts = { error: 0, warning: 0, note: 0 };
  for (const finding of kept) counts[finding.severity] += 1;
  return { routes: routes.length, findings: kept, counts };
}

/** Whether `report` has a finding at `failOn` or worse. */
export function shouldFail(report: AuditReport, failOn: AuditFailOn): boolean {
  if (failOn === 'none') return false;
  const threshold = SEVERITY_ORDER.indexOf(failOn);
  return report.findings.some((finding) => SEVERITY_ORDER.indexOf(finding.severity) <= threshold);
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** One block per finding (`SEVERITY rule METHOD /path` + indented message) and a summary line. */
export function formatAuditText(report: AuditReport): string {
  const ruleWidth = Math.max(0, ...report.findings.map((finding) => finding.rule.length)) + 2;
  const lines = report.findings.flatMap((finding) => [
    `${finding.severity.toUpperCase().padEnd(9)}${finding.rule.padEnd(ruleWidth)}${finding.method} ${finding.path}`,
    `${' '.repeat(9)}${finding.message}`,
    ...(finding.accepted === undefined ? [] : [`${' '.repeat(9)}accepted: ${finding.accepted}`]),
  ]);
  const { error, warning, note } = report.counts;
  const summary = report.findings.length === 0
    ? 'no findings'
    : [plural(error, 'error'), plural(warning, 'warning'), plural(note, 'note')].join(', ');
  return [...lines, `${plural(report.routes, 'route')}: ${summary}`].join('\n');
}

export interface SarifLog {
  readonly version: '2.1.0';
  readonly $schema: string;
  readonly runs: readonly {
    readonly tool: { readonly driver: { readonly name: string; readonly informationUri: string; readonly rules: readonly { id: string; shortDescription: { text: string }; defaultConfiguration: { level: AuditSeverity } }[] } };
    readonly results: readonly {
      ruleId: AuditRuleId;
      level: AuditSeverity;
      message: { text: string };
      locations: readonly unknown[];
      suppressions?: readonly { kind: 'inSource'; justification: string }[];
    }[];
  }[];
}

/** SARIF 2.1.0 (GitHub code scanning). `uri` is the app module every result points at. */
export function auditToSarif(report: AuditReport, options: { readonly uri?: string } = {}): SarifLog {
  const uri = options.uri ?? 'app';
  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [{
      tool: {
        driver: {
          name: 'tupik-audit',
          informationUri: 'https://github.com/CodeHamper/tupikjs/tree/main/packages/openapi#readme',
          rules: RULE_ORDER.map((id) => ({ id, shortDescription: { text: AUDIT_RULES[id].description }, defaultConfiguration: { level: AUDIT_RULES[id].severity } })),
        },
      },
      results: report.findings.map((finding) => ({
        ...(finding.accepted === undefined ? {} : { suppressions: [{ kind: 'inSource' as const, justification: finding.accepted }] }),
        ruleId: finding.rule,
        level: finding.severity,
        message: { text: finding.message },
        locations: [{
          physicalLocation: { artifactLocation: { uri }, region: { startLine: 1 } },
          logicalLocations: [{ name: label(finding), kind: 'function' }],
        }],
      })),
    }],
  };
}

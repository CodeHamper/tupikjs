import type { ClassPaths, RouteMeta } from '@tupik/core';
import { diffContracts, snapshotContract } from './contract.js';
import type { ContractAppLike, ContractChange, ContractSnapshot } from './contract.js';
import { isRecord, jsonSchemaOf } from './schema-json.js';
import type { SchemaConverter } from './schema-json.js';
import { detectWeakenings } from './weakening.js';
import type { ContractWeakening } from './weakening.js';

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
  | 'idempotency-without-principal'
  | 'response-not-shaped'
  | 'public-route'
  | 'breaking-change'
  | 'contract-warning'
  | 'security-weakened';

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
  'idempotency-without-principal': { severity: 'warning', description: 'An idempotency middleware without a principal replays one caller\'s response to another caller that sends the same key.' },
  'response-not-shaped': { severity: 'warning', description: 'A declared response status is sent as is: its schema has no field list, so undeclared fields are not removed (a route without any response schema is a note).' },
  'public-route': { severity: 'note', description: 'The route is public: anyone may call it.' },
  'breaking-change': { severity: 'error', description: 'The route contract changed in a way that breaks clients.' },
  'contract-warning': { severity: 'warning', description: 'The route contract changed in a way clients or reviewers should notice.' },
  'security-weakened': { severity: 'warning', description: 'A protection the contract baseline had is weaker or gone: access rule, data class, request schema, response shaping or rate limit.' },
};

const SEVERITY_ORDER: readonly AuditSeverity[] = ['error', 'warning', 'note'];
const RULE_ORDER = Object.keys(AUDIT_RULES) as AuditRuleId[];
const WRITE_METHODS: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SENSITIVE_CLASSES = ['pii', 'health'] as const;
const INPUT_SLOTS = ['body', 'query', 'params', 'headers'] as const;

/** The data classes an acceptance can name. */
export type SensitiveClass = (typeof SENSITIVE_CLASSES)[number];

/**
 * What a scoped acceptance covers: a finding is covered only for the items that match every listed dimension.
 * `classes` are data classes; `fields` are paths as the report names them (`body.email`,
 * `query.page`, `response.200.profile.diagnosis`).
 */
export interface AuditAcceptScope {
  readonly classes?: readonly SensitiveClass[];
  readonly fields?: readonly string[];
}

/** Rules whose findings list data fields, and so accept a scope. */
const SCOPED_RULES: readonly AuditRuleId[] = ['public-sensitive-data', 'sensitive-data', 'sensitive-data-in-query'];

export interface AuditFinding {
  readonly rule: AuditRuleId;
  readonly severity: AuditSeverity;
  readonly method: string;
  readonly path: string;
  readonly message: string;
  /** Reason the route gave with `acceptAudit` (the finding is then a `note`). */
  readonly accepted?: string;
  /** Scope of a scoped acceptance, as the report writes it (`classes: pii; fields: body.email`). */
  readonly acceptedScope?: string;
}

const ACCEPT_PREFIX = 'audit-accept:';
const FIELD_PATH = /^(body|query|params|headers|response\.[1-5]\d\d)\.\S/;

/**
 * Route tag that accepts one audit finding on purpose, with the reason the
 * report shows: `tags: [acceptAudit('public-sensitive-data', 'sign-up receives the e-mail')]`.
 * The finding stays in the report as a `note` (SARIF: suppressed in source).
 *
 * With `scope`, the acceptance covers only the listed data classes and/or fields, and the finding
 * reopens at its original severity when the route grows beyond them (for example, a new `health`
 * field). Scopes apply to `public-sensitive-data`, `sensitive-data` and `sensitive-data-in-query`.
 * Without `scope` the acceptance covers the whole finding, including fields added later.
 */
export function acceptAudit(rule: AuditRuleId, reason: string, scope?: AuditAcceptScope): string {
  if (reason.trim() === '') throw new TypeError(`acceptAudit: give the reason for accepting '${rule}'`);
  if (scope === undefined) return `${ACCEPT_PREFIX}${rule}=${reason.trim()}`;
  if (!SCOPED_RULES.includes(rule)) throw new TypeError(`acceptAudit: '${rule}' takes no scope; scopes apply to ${SCOPED_RULES.join(', ')}`);
  const parts: string[] = [];
  if (scope.classes !== undefined) {
    if (scope.classes.length === 0) throw new TypeError(`acceptAudit: scope.classes is empty for '${rule}'; list 'pii' and/or 'health'`);
    for (const dataClass of scope.classes) {
      if (!isSensitiveClass(dataClass)) throw new TypeError(`acceptAudit: scope.classes takes 'pii' and 'health', not '${String(dataClass)}'`);
    }
    parts.push(`classes:${scope.classes.map(encodeItem).join(',')}`);
  }
  if (scope.fields !== undefined) {
    if (scope.fields.length === 0) throw new TypeError(`acceptAudit: scope.fields is empty for '${rule}'; list paths such as 'body.email'`);
    for (const field of scope.fields) {
      if (!FIELD_PATH.test(field)) throw new TypeError(`acceptAudit: scope.fields takes paths as the report shows them, e.g. 'body.email' or 'response.200.profile.diagnosis', not '${field}'`);
    }
    parts.push(`fields:${scope.fields.map(encodeItem).join(',')}`);
  }
  if (parts.length === 0) throw new TypeError(`acceptAudit: scope for '${rule}' needs classes and/or fields`);
  return `${ACCEPT_PREFIX}${rule};${parts.join(';')}=${reason.trim()}`;
}

function encodeItem(value: string): string {
  return encodeURIComponent(value);
}

function isSensitiveClass(value: unknown): value is SensitiveClass {
  return typeof value === 'string' && (SENSITIVE_CLASSES as readonly string[]).includes(value);
}

function decodeItems(text: string): string[] | undefined {
  const items: string[] = [];
  for (const raw of text.split(',')) {
    try {
      items.push(decodeURIComponent(raw));
    } catch {
      return undefined;
    }
  }
  return items;
}

/** `classes:pii,health;fields:body.email` (the text between the rule and the reason) or `undefined` when malformed. */
function parseScope(text: string): AuditAcceptScope | undefined {
  let classes: SensitiveClass[] | undefined;
  let fields: string[] | undefined;
  for (const segment of text.split(';')) {
    const colon = segment.indexOf(':');
    const key = colon === -1 ? '' : segment.slice(0, colon);
    const items = colon === -1 ? undefined : decodeItems(segment.slice(colon + 1));
    if (items === undefined || items.length === 0) return undefined;
    if (key === 'classes' && classes === undefined && items.every(isSensitiveClass)) classes = items.filter(isSensitiveClass);
    else if (key === 'fields' && fields === undefined) fields = items;
    else return undefined;
  }
  if (classes === undefined && fields === undefined) return undefined;
  return { ...(classes === undefined ? {} : { classes }), ...(fields === undefined ? {} : { fields }) };
}

/** `accepted` with the reason (and scope), `ignored` when the tag has no reason or a malformed scope, `{}` when none. */
interface Acceptance {
  readonly accepted?: string;
  readonly scope?: AuditAcceptScope;
  readonly ignored?: 'reason' | 'scope';
}

function acceptanceOf(tags: ReadonlySet<string>, rule: AuditRuleId): Acceptance {
  for (const tag of tags) {
    if (!tag.startsWith(ACCEPT_PREFIX + rule)) continue;
    let rest = tag.slice(ACCEPT_PREFIX.length + rule.length);
    if (rest !== '' && !rest.startsWith('=') && !rest.startsWith(';')) continue;
    let scope: AuditAcceptScope | undefined;
    if (rest.startsWith(';')) {
      const equals = rest.indexOf('=');
      const parsed = equals === -1 ? undefined : parseScope(rest.slice(1, equals));
      if (parsed === undefined || !SCOPED_RULES.includes(rule)) return { ignored: 'scope' };
      scope = parsed;
      rest = rest.slice(equals);
    }
    const reason = rest.startsWith('=') ? rest.slice(1).trim() : '';
    if (reason === '') return { ignored: 'reason' };
    return scope === undefined ? { accepted: reason } : { accepted: reason, scope };
  }
  return {};
}

export interface AuditReport {
  readonly routes: number;
  readonly findings: readonly AuditFinding[];
  readonly counts: Readonly<Record<AuditSeverity, number>>;
}

export interface AuditOptions {
  /** Previous contract snapshot: breaking changes are errors, contract warnings and weaker protections are warnings. */
  readonly baseline?: ContractSnapshot;
  /** Tag a rate-limit middleware adds to `meta.tags`. Default `'rate-limited'`. */
  readonly rateLimitTag?: string;
  /** Path parameter names treated as record ids. Default: `id`, `*Id`, `*_id`. */
  readonly idParam?: RegExp;
  readonly disable?: readonly AuditRuleId[];
  /** Used for required body fields when comparing with `baseline`, and to read response fields in `response-not-shaped`. */
  readonly schemaConverter?: SchemaConverter;
}

type AuditRoute = ContractAppLike['routes'][number] & { readonly meta?: RouteMeta | undefined };

/** One data field the route sends or receives. `status` is set for response fields. */
interface SensitiveItem {
  readonly slot: (typeof INPUT_SLOTS)[number] | 'response';
  readonly status?: string;
  readonly path: string;
  readonly dataClass: SensitiveClass;
}

/** One result of a check; `items` is set for the rules whose findings a scope can cover. */
interface CheckResult {
  readonly rule: AuditRuleId;
  readonly message: string;
  readonly severity?: AuditSeverity;
  readonly items?: readonly SensitiveItem[];
}

type Check = (route: AuditRoute & { readonly meta: RouteMeta }, options: ResolvedOptions) => readonly CheckResult[];

interface ResolvedOptions {
  readonly rateLimitTag: string;
  readonly idParam: RegExp;
  readonly schemaConverter: SchemaConverter | undefined;
}

const DEFAULT_ID_PARAM = /^(id|.+Id|.+_id)$/;
/** Route tag `idempotency()` sets when it has no `principal` (same value as `IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG`). */
const IDEMPOTENCY_TAG = 'idempotency-without-principal';

/** `RouteMeta` as built by a core that also reports the statuses whose response is not shaped. */
type ShapeAwareMeta = RouteMeta & { readonly unshaped?: readonly number[] };

function label(route: { readonly method: string; readonly path: string }): string {
  return `${route.method} ${route.path}`;
}

function itemsOf(paths: ClassPaths | undefined, slot: SensitiveItem['slot'], status?: string): SensitiveItem[] {
  return SENSITIVE_CLASSES.flatMap((dataClass) => (paths?.[dataClass] ?? []).map((path) => (
    status === undefined ? { slot, path, dataClass } : { slot, status, path, dataClass }
  )));
}

/** Every pii/health field of the route, inputs first, in the order the report shows them. */
function sensitiveItems(meta: RouteMeta): SensitiveItem[] {
  const classes = meta.dataClasses;
  return [
    ...INPUT_SLOTS.flatMap((slot) => itemsOf(classes[slot], slot)),
    ...Object.entries(classes.response ?? {}).flatMap(([status, paths]) => itemsOf(paths, 'response', status)),
  ];
}

function itemLabel(item: SensitiveItem): string {
  return `${item.slot}.${item.path} (${item.dataClass})`;
}

function itemKey(item: SensitiveItem): string {
  return item.status === undefined ? `${item.slot}.${item.path}` : `response.${item.status}.${item.path}`;
}

/** `body.email (pii); response 200: profile.diagnosis (health)` or `''`. */
function describeItems(items: readonly SensitiveItem[]): string {
  const inputs = items.filter((item) => item.status === undefined).map(itemLabel);
  const statuses = [...new Set(items.flatMap((item) => (item.status === undefined ? [] : [item.status])))];
  const outputs = statuses.map((status) => {
    const list = items.filter((item) => item.status === status).map((item) => `${item.path} (${item.dataClass})`);
    return `response ${status}: ${list.join(', ')}`;
  });
  return [...(inputs.length > 0 ? [inputs.join(', ')] : []), ...outputs].join('; ');
}

/** `body.email (pii); response 200: profile.diagnosis (health)` or `''`. */
export function describeSensitiveData(meta: RouteMeta): string {
  return describeItems(sensitiveItems(meta));
}

function describeScope(scope: AuditAcceptScope): string {
  return [
    ...(scope.classes === undefined ? [] : [`classes: ${scope.classes.join(', ')}`]),
    ...(scope.fields === undefined ? [] : [`fields: ${scope.fields.join(', ')}`]),
  ].join('; ');
}

function isCovered(item: SensitiveItem, scope: AuditAcceptScope): boolean {
  const classOk = scope.classes === undefined || scope.classes.includes(item.dataClass);
  const fieldOk = scope.fields === undefined || scope.fields.includes(itemKey(item));
  return classOk && fieldOk;
}

/** The rule's message for `items` of `route` (a subset of the route's fields when a scope covers the rest). */
function sensitiveMessage(rule: AuditRuleId, route: { readonly method: string; readonly path: string; readonly meta: RouteMeta }, items: readonly SensitiveItem[]): string {
  const data = describeItems(items);
  if (rule === 'public-sensitive-data') {
    return `${label(route)} is public and handles ${data}: require a principal (access: 'authenticated', owner or a policy) or stop sending the data`;
  }
  if (rule === 'sensitive-data') {
    return `${label(route)} handles ${data}: record its purpose and legal basis in the data map (tupik data-map --config)`;
  }
  const query = items.map(itemLabel).join(', ');
  return `${label(route)} receives ${query} in the query string: query values reach URLs, logs and browser history; send personal data in the request body of a protected route or accept with acceptAudit('sensitive-data-in-query', '<reason>')`;
}

/** Named `:param` and `*wildcard` segments whose name matches `pattern`. */
function idParams(path: string, pattern: RegExp): string[] {
  return path.split('/').filter((segment) => (segment.startsWith(':') || segment.startsWith('*')) && pattern.test(segment.slice(1)));
}

/** Declared statuses whose response is sent as is (per the core's `unshaped`, minus those a `schemaConverter` shapes). */
function unshapedStatuses(route: AuditRoute & { readonly meta: RouteMeta }, options: ResolvedOptions): number[] {
  const declared: unknown = (route.meta as ShapeAwareMeta).unshaped;
  if (!Array.isArray(declared)) return [];
  const converter = options.schemaConverter;
  return declared
    .filter((status): status is number => typeof status === 'number')
    // Statuses that carry no body have nothing to shape.
    .filter((status) => !(status < 200 || status === 204 || status === 205 || status === 304))
    .filter((status) => {
      const schema = route.schema?.response?.[status];
      if (converter === undefined || schema === undefined) return true;
      const json = jsonSchemaOf(schema, 'output', converter);
      return json === undefined || !isRecord(json['properties']);
    })
    .sort((a, b) => a - b);
}

function hasResponseSchema(route: AuditRoute): boolean {
  return route.schema?.response !== undefined && Object.keys(route.schema.response).length > 0;
}

/** Route checks in rule order. */
const CHECKS: readonly Check[] = [
  (route) => {
    const items = sensitiveItems(route.meta);
    if (items.length === 0) return [];
    const rule: AuditRuleId = route.meta.access === 'public' ? 'public-sensitive-data' : 'sensitive-data';
    return [{ rule, message: sensitiveMessage(rule, route, items), items }];
  },
  (route) => {
    const items = sensitiveItems(route.meta).filter((item) => item.slot === 'query' && item.status === undefined);
    if (items.length === 0) return [];
    return [{ rule: 'sensitive-data-in-query', message: sensitiveMessage('sensitive-data-in-query', route, items), items }];
  },
  (route) => (
    route.meta.access === 'public' && WRITE_METHODS.has(route.method)
      ? [{ rule: 'public-write', message: `${label(route)} is public and changes state: require a principal, or accept with acceptAudit('public-write', '<reason>') for sign-in, sign-up or webhooks` }]
      : []
  ),
  (route, options) =>
    WRITE_METHODS.has(route.method) && !route.meta.tags.has(options.rateLimitTag)
      ? [{ rule: 'write-without-rate-limit', message: `${label(route)} writes without rate limiting: add a rate limit middleware tagged '${options.rateLimitTag}' (withTags(rateLimit(...), '${options.rateLimitTag}'))` }]
      : [],
  (route, options) => {
    if (route.meta.access === 'owner' || route.meta.access === 'policy') return [];
    const params = idParams(route.path, options.idParam);
    return params.length === 0
      ? []
      : [{ rule: 'id-without-owner', message: `${label(route)} reads ${params.join(', ')} without checking who owns the record: use access: { owner: (ctx) => <owner id of the record> } or a policy` }];
  },
  (route) => {
    if (!route.meta.tags.has(IDEMPOTENCY_TAG)) return [];
    // A public route shares its keys between callers too, but anyone may call it anyway: a note there.
    const message = route.meta.auth === 'none'
      ? `${label(route)} is public and idempotent without a principal: keys are shared between callers; pass a principal to scope them, or state the decision with principal: false`
      : `${label(route)} is idempotent without a principal: a replayed response reaches every caller that sends the same key; pass principal to scope keys to the caller, or state the decision with principal: false`;
    return [{ rule: 'idempotency-without-principal', message, ...(route.meta.auth === 'none' ? { severity: 'note' as const } : {}) }];
  },
  (route, options) => {
    const unshaped = unshapedStatuses(route, options);
    if (unshaped.length > 0) {
      return [{
        rule: 'response-not-shaped',
        message: `${label(route)} sends the response of ${unshaped.join(', ')} as is: its schema has no field list, so fields it does not declare are not removed; declare the fields with a JSON Schema, classify(schema, classes, { fields }) or pass schemaConverter to the audit`,
      }];
    }
    if (hasResponseSchema(route)) return [];
    // The audit cannot see what the handler returns, so a route without a response schema is a note, never a
    // warning: most such routes answer with a status only. The note names the input data when there is some.
    const items = sensitiveItems(route.meta);
    const handles = items.length === 0 ? '' : ` and handles ${describeItems(items)}`;
    return [{
      rule: 'response-not-shaped',
      severity: 'note',
      message: `${label(route)} declares no response schema${handles}: its responses are sent as is; declare the response schemas if the handler returns data`,
    }];
  },
  (route) => (route.meta.access === 'public' ? [{ rule: 'public-route', message: `${label(route)} is public: anyone may call it` }] : []),
];

function contractFinding(change: ContractChange): AuditFinding | undefined {
  if (change.severity === 'compatible') return undefined;
  const rule: AuditRuleId = change.severity === 'breaking' ? 'breaking-change' : 'contract-warning';
  const detail = change.detail === undefined ? '' : ` (${change.detail})`;
  return { rule, severity: AUDIT_RULES[rule].severity, method: change.method, path: change.path, message: `${change.kind}${detail}` };
}

const WEAKENING_ADVICE = 'restore it, or write the baseline again (tupik contract snapshot) if a reviewer agreed to the change';

function weakeningFinding({ kind, method, path, detail }: ContractWeakening): AuditFinding {
  const rule = 'security-weakened';
  return { rule, severity: AUDIT_RULES[rule].severity, method, path, message: `${kind}${detail === undefined ? '' : ` (${detail})`}: ${WEAKENING_ADVICE}` };
}

interface RouteFinding extends AuditFinding {
  readonly order: number;
}

/** The findings of one check result, after the acceptance of its route (a scope may leave some fields open). */
function findingsOf(route: AuditRoute & { readonly meta: RouteMeta }, result: CheckResult, order: number): RouteFinding[] {
  const { rule, items } = result;
  const base = { rule, method: route.method, path: route.path, order };
  const defaultSeverity = result.severity ?? AUDIT_RULES[rule].severity;
  const acceptance = acceptanceOf(route.meta.tags, rule);
  if (acceptance.ignored === 'scope') {
    return [{ ...base, severity: defaultSeverity, message: `${result.message} (acceptance ignored: its scope is not valid; create it with acceptAudit(rule, reason, scope))` }];
  }
  if (acceptance.ignored === 'reason') {
    return [{ ...base, severity: defaultSeverity, message: `${result.message} (acceptance ignored: it has no reason; use acceptAudit(rule, reason))` }];
  }
  if (acceptance.accepted === undefined) return [{ ...base, severity: defaultSeverity, message: result.message }];
  const { accepted, scope } = acceptance;
  if (scope === undefined || items === undefined) {
    return [{ ...base, severity: 'note', message: result.message, accepted }];
  }
  const uncovered = items.filter((item) => !isCovered(item, scope));
  if (uncovered.length === 0) {
    return [{ ...base, severity: 'note', message: result.message, accepted, acceptedScope: describeScope(scope) }];
  }
  // The scope covers part of the data: the finding reopens and names what the acceptance does not cover.
  const message = `${sensitiveMessage(rule, route, uncovered)}. The scoped acceptance covers only ${describeScope(scope)}; the fields listed above are not covered`;
  return [{ ...base, severity: defaultSeverity, message }];
}

/** Security audit of an app's route metadata (and of its contract against `baseline`). */
export function auditApp(app: ContractAppLike, options: AuditOptions = {}): AuditReport {
  const resolved: ResolvedOptions = {
    rateLimitTag: options.rateLimitTag ?? 'rate-limited',
    idParam: options.idParam ?? DEFAULT_ID_PARAM,
    schemaConverter: options.schemaConverter,
  };
  const disabled = new Set(options.disable ?? []);
  const findings: RouteFinding[] = [];
  const routes = app.routes as readonly AuditRoute[];

  routes.forEach((route, order) => {
    const meta = route.meta;
    if (meta === undefined) return;
    for (const check of CHECKS) {
      for (const result of check({ ...route, meta }, resolved)) {
        findings.push(...findingsOf({ ...route, meta }, result, order));
      }
    }
  });
  if (options.baseline !== undefined) {
    const current = snapshotContract(app, {
      rateLimitTag: resolved.rateLimitTag,
      ...(options.schemaConverter === undefined ? {} : { schemaConverter: options.schemaConverter }),
    });
    const contractFindings = [
      ...diffContracts(options.baseline, current).map(contractFinding),
      ...detectWeakenings(options.baseline, current).map(weakeningFinding),
    ];
    contractFindings.forEach((finding, index) => {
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

/** Whether `report` has a `security-weakened` finding (`--fail-on-weakening`, whatever `--fail-on` says). */
export function hasWeakenings(report: AuditReport): boolean {
  return report.findings.some((finding) => finding.rule === 'security-weakened');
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
    ...(finding.accepted === undefined ? [] : [`${' '.repeat(9)}accepted: ${finding.accepted}${finding.acceptedScope === undefined ? '' : ` (scope: ${finding.acceptedScope})`}`]),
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
        ...(finding.accepted === undefined
          ? {}
          : { suppressions: [{ kind: 'inSource' as const, justification: finding.acceptedScope === undefined ? finding.accepted : `${finding.accepted} (scope: ${finding.acceptedScope})` }] }),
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

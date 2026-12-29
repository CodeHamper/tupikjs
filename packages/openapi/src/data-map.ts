import type { AccessKind, ClassPaths, DataClass, RouteMeta } from '@tupik/core';
import type { ContractAppLike } from './contract.js';
import { isRecord } from './schema-json.js';
import { SUBJECT_REQUEST_TAGS } from './subject-requests.js';
import type { SubjectRequestKind } from './subject-requests.js';

/** What the team writes about a route's processing (merged into the map). */
export interface DataMapAnnotation {
  readonly purpose?: string;
  /** LGPD art. 7/11 or GDPR art. 6/9 basis, in your words. */
  readonly legalBasis?: string;
  readonly retention?: string;
  readonly notes?: string;
}

/** `tupik data-map --config <file>`: annotations per `METHOD /path`, plus defaults for every route. */
export interface DataMapConfig {
  readonly defaults?: DataMapAnnotation;
  readonly routes?: Readonly<Record<string, DataMapAnnotation>>;
}

export type FieldsByClass = { readonly [TClass in DataClass]?: readonly string[] };

export interface DataMapEntry extends DataMapAnnotation {
  readonly method: string;
  readonly path: string;
  readonly access: AccessKind;
  /** Request fields per class, prefixed by slot (`body.email`). */
  readonly receives: FieldsByClass;
  /** Response fields per class, by status. */
  readonly returns: Readonly<Record<number, FieldsByClass>>;
}

export interface DataMap {
  readonly routes: readonly DataMapEntry[];
  /** Subject request routes (`defineSubjectRequests`), as `METHOD /path`. */
  readonly subjectRequests: { readonly [TKind in SubjectRequestKind]?: string };
  /** Routes with classified data but no purpose or legal basis. */
  readonly unannotated: readonly string[];
  /** Config keys (`METHOD /path`) that match no route of the app: usually a typo, so their annotation is dropped. */
  readonly unmatchedConfig: readonly string[];
}

const ANNOTATION_KEYS = ['purpose', 'legalBasis', 'retention', 'notes'] as const;
const ROUTE_KEY = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \//;
const CLASS_ORDER: readonly DataClass[] = ['pii', 'health', 'secret'];
const INPUT_SLOTS = ['body', 'query', 'params', 'headers'] as const;

function parseAnnotation(value: unknown, where: string): DataMapAnnotation {
  if (!isRecord(value)) throw new Error(`invalid data map config: ${where} must be an object`);
  const annotation: { -readonly [K in keyof DataMapAnnotation]: DataMapAnnotation[K] } = {};
  for (const [key, text] of Object.entries(value)) {
    if (!(ANNOTATION_KEYS as readonly string[]).includes(key)) {
      throw new Error(`invalid data map config: unknown key "${key}" in ${where} (use ${ANNOTATION_KEYS.join(', ')})`);
    }
    if (typeof text !== 'string') throw new Error(`invalid data map config: ${where}.${key} must be a string`);
    annotation[key as keyof DataMapAnnotation] = text;
  }
  return annotation;
}

/** Validates untrusted JSON (the `--config` file) as a `DataMapConfig`. */
export function parseDataMapConfig(value: unknown): DataMapConfig {
  if (!isRecord(value)) throw new Error('invalid data map config: expected a JSON object');
  const config: { defaults?: DataMapAnnotation; routes?: Record<string, DataMapAnnotation> } = {};
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'defaults') config.defaults = parseAnnotation(entry, 'defaults');
    else if (key === 'routes') {
      if (!isRecord(entry)) throw new Error('invalid data map config: routes must be an object keyed by "METHOD /path"');
      for (const route of Object.keys(entry)) {
        // Keys must match buildDataMap's `${method} ${path}`; a typo would otherwise drop the annotation silently.
        if (!ROUTE_KEY.test(route)) throw new Error(`invalid data map config: routes key ${JSON.stringify(route)} must be "METHOD /path" (e.g. "GET /users/:id")`);
      }
      config.routes = Object.fromEntries(Object.entries(entry).map(([route, annotation]) => [route, parseAnnotation(annotation, `routes[${JSON.stringify(route)}]`)]));
    } else throw new Error(`invalid data map config: unknown key "${key}" (use defaults, routes)`);
  }
  return config;
}

function prefixed(paths: ClassPaths | undefined, prefix: string): Partial<Record<DataClass, string[]>> {
  const out: Partial<Record<DataClass, string[]>> = {};
  for (const dataClass of CLASS_ORDER) {
    const list = paths?.[dataClass];
    if (list !== undefined && list.length > 0) out[dataClass] = list.map((path) => prefix + path);
  }
  return out;
}

function receivesOf(meta: RouteMeta): FieldsByClass {
  const merged: Partial<Record<DataClass, string[]>> = {};
  for (const slot of INPUT_SLOTS) {
    for (const [dataClass, list] of Object.entries(prefixed(meta.dataClasses[slot], `${slot}.`)) as [DataClass, string[]][]) {
      (merged[dataClass] ??= []).push(...list);
    }
  }
  return merged;
}

function returnsOf(meta: RouteMeta): Record<number, FieldsByClass> {
  return Object.fromEntries(Object.entries(meta.dataClasses.response ?? {}).map(([status, paths]) => [Number(status), prefixed(paths, '')]));
}

function subjectKind(meta: RouteMeta): SubjectRequestKind | undefined {
  return (Object.keys(SUBJECT_REQUEST_TAGS) as SubjectRequestKind[]).find((kind) => meta.tags.has(SUBJECT_REQUEST_TAGS[kind]));
}

/** Inventory of the personal data each route receives and returns, merged with `config`. */
export function buildDataMap(app: ContractAppLike, config: DataMapConfig = {}): DataMap {
  const routes: DataMapEntry[] = [];
  const subjectRequests: { -readonly [TKind in SubjectRequestKind]?: string } = {};
  const unannotated: string[] = [];
  for (const route of app.routes) {
    const meta = route.meta;
    if (meta === undefined) continue;
    const key = `${route.method} ${route.path}`;
    const kind = subjectKind(meta);
    if (kind !== undefined) subjectRequests[kind] = key;
    const receives = receivesOf(meta);
    const returns = returnsOf(meta);
    if (Object.keys(receives).length === 0 && Object.keys(returns).length === 0) continue;
    const annotation = { ...config.defaults, ...config.routes?.[key] };
    routes.push({ method: route.method, path: route.path, access: meta.access, receives, returns, ...annotation });
    if (annotation.purpose === undefined || annotation.legalBasis === undefined) unannotated.push(key);
  }
  const known = new Set(app.routes.map((route) => `${route.method} ${route.path}`));
  const unmatchedConfig = Object.keys(config.routes ?? {}).filter((key) => !known.has(key));
  return { routes, subjectRequests, unannotated, unmatchedConfig };
}

function listFields(fields: FieldsByClass): string {
  return CLASS_ORDER.flatMap((dataClass) => (fields[dataClass] ?? []).map((path) => `${path} (${dataClass})`)).join(', ');
}

/** One Markdown table cell: a literal backslash or pipe is escaped, so the row keeps its columns, and line breaks become spaces. */
function cell(text: string | undefined): string {
  return text === undefined || text === '' ? '—' : text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r\n|\r|\n/g, ' ');
}

/** Markdown report: one table row per route, then the subject requests and the routes still missing a legal basis. */
export function formatDataMapMarkdown(map: DataMap): string {
  const rows = map.routes.map((entry) => {
    const returns = Object.entries(entry.returns).map(([status, fields]) => `${status}: ${listFields(fields)}`).join('; ');
    return `| ${cell(`${entry.method} ${entry.path}`)} | ${entry.access} | ${cell(listFields(entry.receives))} | ${cell(returns)} | ${cell(entry.purpose)} | ${cell(entry.legalBasis)} |`;
  });
  const requests = (Object.entries(map.subjectRequests) as [SubjectRequestKind, string][])
    .map(([kind, route]) => `- ${kind === 'export' ? 'Export' : 'Erase'}: \`${route}\``);
  return [
    '# Personal data map',
    '',
    'Generated by `tupik data-map` from the route metadata (`classify`). Purpose and legal basis come from the config file.',
    '',
    '| Route | Access | Receives | Returns | Purpose | Legal basis |',
    '| --- | --- | --- | --- | --- | --- |',
    ...(rows.length === 0 ? ['| — | — | — | — | — | — |'] : rows),
    '',
    '## Data subject requests',
    '',
    ...(requests.length === 0 ? ['No subject request routes: add `defineSubjectRequests({ export, erase })`.'] : requests),
    '',
    '## Missing purpose or legal basis',
    '',
    ...(map.unannotated.length === 0 ? ['None.'] : map.unannotated.map((route) => `- \`${route}\``)),
    '',
    '## Config entries without a route',
    '',
    ...(map.unmatchedConfig.length === 0 ? ['None.'] : map.unmatchedConfig.map((route) => `- \`${route}\``)),
    '',
  ].join('\n');
}

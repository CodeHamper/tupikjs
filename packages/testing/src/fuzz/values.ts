/** Deterministic PRNG and hostile values for `fuzz`. No dependency, no `Math.random`. */

export type Random = () => number;

/** mulberry32: small, fast and good enough to pick test inputs reproducibly. */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a, to derive one stream per route from the seed. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

export function shuffle<T>(random: Random, items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = copy[i] as T;
    copy[i] = copy[j] as T;
    copy[j] = a;
  }
  return copy;
}

export interface NamedValue {
  readonly name: string;
  readonly value: unknown;
}

export type JsonSchemaObject = Record<string, unknown>;

function isRecord(value: unknown): value is JsonSchemaObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const FORMAT_SAMPLES: Readonly<Record<string, string>> = {
  email: 'fuzz@example.com',
  uuid: '00000000-0000-4000-8000-000000000000',
  'date-time': '2026-01-01T00:00:00Z',
  date: '2026-01-01',
  uri: 'https://example.com/',
};

/** First declared type (`type: ['string', 'null']` → `string`). */
export function schemaType(json: JsonSchemaObject | undefined): string | undefined {
  const type = json?.['type'];
  if (typeof type === 'string') return type;
  if (Array.isArray(type)) return type.find((item): item is string => typeof item === 'string' && item !== 'null');
  if (json !== undefined && isRecord(json['properties'])) return 'object';
  return undefined;
}

/** A plausible valid value for `json` (the base the mutations start from). */
export function sampleFromSchema(json: JsonSchemaObject | undefined, depth = 0): unknown {
  if (json === undefined || depth > 6) return undefined;
  if (json['const'] !== undefined) return json['const'];
  if (Array.isArray(json['enum']) && json['enum'].length > 0) return json['enum'][0];
  if (json['default'] !== undefined) return json['default'];
  const branches = json['anyOf'] ?? json['oneOf'];
  if (Array.isArray(branches) && isRecord(branches[0])) return sampleFromSchema(branches[0], depth + 1);
  switch (schemaType(json)) {
    case 'object': {
      const properties = isRecord(json['properties']) ? json['properties'] : {};
      return Object.fromEntries(Object.entries(properties).map(([key, child]) => [key, sampleFromSchema(isRecord(child) ? child : undefined, depth + 1) ?? 'fuzz']));
    }
    case 'array':
      return isRecord(json['items']) ? [sampleFromSchema(json['items'], depth + 1)] : [];
    case 'string': {
      const format = json['format'];
      return (typeof format === 'string' ? FORMAT_SAMPLES[format] : undefined) ?? 'fuzz';
    }
    case 'integer':
    case 'number':
      return typeof json['minimum'] === 'number' ? json['minimum'] : 1;
    case 'boolean':
      return true;
    case 'null':
      return null;
    default:
      return 'fuzz';
  }
}

/** Values of another JSON type than `type` (`undefined`: unknown type). */
const WRONG_TYPES: Readonly<Record<string, readonly NamedValue[]>> = {
  string: [{ name: 'number', value: 12345 }, { name: 'boolean', value: true }, { name: 'null', value: null }, { name: 'object', value: {} }, { name: 'array', value: [] }],
  number: [{ name: 'numeric string', value: '1e3' }, { name: 'null', value: null }, { name: 'boolean', value: true }, { name: 'object', value: {} }],
  integer: [{ name: 'float', value: 1.5 }, { name: 'numeric string', value: '42' }, { name: 'null', value: null }, { name: 'object', value: {} }],
  boolean: [{ name: 'string', value: 'true' }, { name: 'number', value: 1 }, { name: 'null', value: null }],
  array: [{ name: 'string', value: 'x' }, { name: 'object', value: { 0: 'x' } }, { name: 'null', value: null }],
  object: [{ name: 'string', value: 'x' }, { name: 'array', value: [] }, { name: 'null', value: null }],
  unknown: [{ name: 'number', value: 12345 }, { name: 'null', value: null }, { name: 'object', value: {} }, { name: 'array', value: [] }],
};

export function wrongTypes(type: string | undefined): readonly NamedValue[] {
  return WRONG_TYPES[type ?? 'unknown'] ?? WRONG_TYPES['unknown'] ?? [];
}

export const EXTREME_NUMBERS: readonly NamedValue[] = [
  { name: 'huge number', value: 1e308 },
  { name: 'huge negative number', value: -1e308 },
  { name: 'unsafe integer', value: 2 ** 53 + 2 },
  { name: 'denormal number', value: 5e-324 },
  { name: 'negative', value: -1 },
];

/** Strings that break naive code: control characters, broken UTF-16, bidi tricks and injection classics. */
export const HOSTILE_STRINGS: readonly NamedValue[] = [
  { name: 'NUL byte', value: 'a\u0000b' },
  { name: 'lone surrogate', value: '\uD800' },
  { name: 'right-to-left override', value: 'invoice\u202Etxt.exe' },
  { name: 'zero-width characters', value: 'ad\u200Bmin\uFEFF' },
  { name: 'combining marks', value: 'Z\u0337\u0327\u031B\u0300\u0301\u0302\u0303' },
  { name: 'emoji sequence', value: '\u{1F469}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}' },
  { name: 'fullwidth homoglyphs', value: '\uFF41\uFF44\uFF4D\uFF49\uFF4E' },
  { name: 'SQL injection', value: "' OR '1'='1' --" },
  { name: 'path traversal', value: '../../../etc/passwd' },
  { name: 'markup', value: '<script>alert(1)</script>' },
  { name: 'empty string', value: '' },
];

/** Values a path segment may carry (encoded by the request builder). */
export const HOSTILE_IDS: readonly NamedValue[] = [
  { name: 'path traversal', value: '../../admin' },
  { name: 'encoded NUL', value: '%00' },
  { name: 'very long id', value: 'i'.repeat(2048) },
  { name: 'negative id', value: '-1' },
  { name: 'huge numeric id', value: '99999999999999999999999999' },
  { name: 'unicode id', value: '\u202E\u0000\u{1F4A9}' },
  { name: 'SQL injection', value: "1' OR '1'='1" },
];

export const GIANT_ARRAY_LENGTH = 10_000;
export const NESTING_DEPTH = 512;
export const POLLUTION_KEY = 'tupikPolluted';

/** Smaller versions of a failing input. Deterministic: no randomness, a fixed order from the largest cut to the smallest. */

/** What a case varies in a request. The headers and the principal stay out of it. */
export interface FuzzInput {
  readonly params: Readonly<Record<string, string>>;
  readonly query: readonly (readonly [string, string])[];
  /** Body text as sent (it may be invalid JSON on purpose). */
  readonly body?: string;
}

/** Lists up to this length also lose their items one by one, and have their items reduced. */
const SMALL = 32;

/** `[start, end)` ranges to keep: cut half, a quarter, ... one item, from the end and then from the start. */
function* cuts(length: number): Generator<readonly [number, number]> {
  for (let size = Math.ceil(length / 2); size >= 1; size = size === 1 ? 0 : Math.ceil(size / 2)) {
    yield [0, length - size];
    yield [size, length];
  }
}

function* smallerStrings(text: string): Generator<string> {
  if (text !== '') yield '';
  for (const [start, end] of cuts(text.length)) if (end > start) yield text.slice(start, end);
}

function* smallerLists<T>(items: readonly T[], reduce: (item: T) => Iterable<T>): Generator<T[]> {
  if (items.length > 0) yield [];
  for (const [start, end] of cuts(items.length)) if (end > start) yield items.slice(start, end);
  if (items.length > SMALL) return;
  for (let i = 1; i < items.length - 1; i++) yield items.toSpliced(i, 1);
  for (const [i, item] of items.entries()) for (const smaller of reduce(item)) yield items.with(i, smaller);
}

function* smallerNumbers(value: number): Generator<number> {
  if (value !== 0) yield 0;
  if (Math.abs(value) > 1) yield Math.sign(value);
  if (!Number.isInteger(value)) yield Math.trunc(value);
}

/** Every candidate is strictly simpler than `value`, so taking one after another always ends. */
export function* smallerValues(value: unknown): Generator<unknown> {
  if (typeof value === 'string') yield* smallerStrings(value);
  else if (typeof value === 'number') yield* smallerNumbers(value);
  else if (Array.isArray(value)) yield* smallerLists<unknown>(value, smallerValues);
  else if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value);
    // `fromEntries` defines own properties, so a `__proto__` member survives as one.
    for (const smaller of smallerLists(entries, function* ([key, item]) {
      for (const next of smallerValues(item)) yield [key, next] as [string, unknown];
    })) yield Object.fromEntries(smaller);
  }
}

function* smallerBodies(text: string): Generator<string> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    yield* smallerStrings(text);
    return;
  }
  for (const smaller of smallerValues(value)) yield JSON.stringify(smaller);
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Whether `value` still names the same route: `.` and `..` would be resolved away by the URL, an empty segment changes
 * the path, and half of a surrogate pair cannot be percent-encoded.
 */
function isSegment(value: string): boolean {
  return decoder.decode(encoder.encode(value)) === value && !value.split('/').some((part) => part === '' || part === '.' || part === '..');
}

/** `fixedParams`: leave the path alone (the case is about that record). A body is reduced, never dropped. */
export function* smallerInputs(input: FuzzInput, fixedParams: boolean): Generator<FuzzInput> {
  for (const query of smallerLists(input.query, function* ([name, value]) {
    for (const smaller of smallerStrings(value)) yield [name, smaller] as const;
  })) yield { ...input, query };
  if (input.body !== undefined) for (const body of smallerBodies(input.body)) yield { ...input, body };
  if (fixedParams) return;
  for (const [name, value] of Object.entries(input.params)) {
    for (const smaller of smallerStrings(value)) if (isSegment(smaller)) yield { ...input, params: { ...input.params, [name]: smaller } };
  }
}

/**
 * Greedy reduction: takes the first smaller input that still fails and starts over from it, until none does or
 * `budget` attempts were made.
 */
export async function shrinkInput(input: FuzzInput, fixedParams: boolean, budget: number, stillFails: (input: FuzzInput) => Promise<boolean>): Promise<FuzzInput> {
  let best = input;
  let left = budget;
  for (;;) {
    let next: FuzzInput | undefined;
    for (const candidate of smallerInputs(best, fixedParams)) {
      if (left-- <= 0) return best;
      if (await stillFails(candidate)) {
        next = candidate;
        break;
      }
    }
    if (next === undefined) return best;
    best = next;
  }
}

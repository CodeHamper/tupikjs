import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { HTTPMethod } from '../../types.js';
import { RadixRouter } from '../radix.js';

// Property tests of the radix router against a naive reference matcher.
// The reference is deliberately slow and simple: it enumerates every route that accepts a path,
// ranks each hit by its segment kinds (static < param < wildcard, a route ending where a wildcard
// route also ends wins), and predicts registration conflicts from the pattern shapes alone.
// A failure prints the fast-check seed, so the run can be replayed with `fc.assert(..., { seed })`.

const STATIC = 0;
const PARAM = 1;
const WILD = 2;

interface Part {
  readonly kind: typeof STATIC | typeof PARAM | typeof WILD;
  /** Static text, or the parameter / wildcard name. */
  readonly text: string;
}

interface Route {
  readonly method: HTTPMethod;
  readonly pattern: string;
  readonly parts: readonly Part[];
}

interface Capture {
  readonly name: string;
  readonly raw: string;
}

interface Expected {
  readonly value: string;
  readonly captures: readonly Capture[];
}

/** Pattern strings in the same syntax the router accepts. A pattern of one empty static segment is `/`. */
function parsePattern(pattern: string): Part[] {
  if (pattern === '/') return [];
  return pattern
    .slice(1)
    .split('/')
    .map((raw): Part => {
      if (raw.startsWith(':')) return { kind: PARAM, text: raw.slice(1) };
      if (raw.startsWith('*')) return { kind: WILD, text: raw.slice(1) || '*' };
      return { kind: STATIC, text: raw };
    });
}

function toRoute(method: HTTPMethod, pattern: string): Route {
  return { method, pattern, parts: parsePattern(pattern) };
}

function hasOwnDuplicateParam(parts: readonly Part[]): boolean {
  const names = parts.filter((part) => part.kind === PARAM).map((part) => part.text);
  return new Set(names).size !== names.length;
}

/** Capture names the router refuses to register: they reach a prototype, or are lost, in a plain `params` object. */
const RESERVED = ['__proto__', 'constructor', 'prototype'];

function hasReservedName(parts: readonly Part[]): boolean {
  return parts.some((part) => part.kind !== STATIC && RESERVED.includes(part.text));
}

/** True when the two patterns cannot both be registered for one method: same node with another name, or a duplicate. */
function blocks(a: readonly Part[], b: readonly Part[]): boolean {
  for (let i = 0; ; i += 1) {
    const pa = a[i];
    const pb = b[i];
    if (pa === undefined || pb === undefined) return pa === pb;
    if (pa.kind !== pb.kind) return false;
    if (pa.kind === STATIC) {
      if (pa.text !== pb.text) return false;
      continue;
    }
    if (pa.text !== pb.text) return true;
  }
}

/** Reference acceptance: the routes the router must take, given registration order. */
function acceptInOrder(routes: readonly Route[]): Route[] {
  const accepted: Route[] = [];
  for (const route of routes) {
    if (hasOwnDuplicateParam(route.parts) || hasReservedName(route.parts)) continue;
    const rejected = accepted.some((other) => other.method === route.method && blocks(other.parts, route.parts));
    if (!rejected) accepted.push(route);
  }
  return accepted;
}

/** All hits of one route against the path segments, each with its segment-kind ranks. */
function collect(
  parts: readonly Part[],
  segs: readonly string[],
  index: number,
  ranks: readonly number[],
  captures: readonly Capture[],
  out: { ranks: readonly number[]; captures: readonly Capture[] }[],
): void {
  const part = parts[index];
  if (part === undefined) {
    if (index === segs.length) out.push({ ranks, captures });
    return;
  }
  if (part.kind === WILD) {
    // A wildcard takes the rest of the path, which is empty when nothing is left.
    out.push({
      ranks: [...ranks, WILD],
      captures: [...captures, { name: part.text, raw: segs.slice(index).join('/') }],
    });
    return;
  }
  const seg = segs[index];
  if (seg === undefined) return;
  if (part.kind === STATIC) {
    if (seg === part.text) collect(parts, segs, index + 1, [...ranks, STATIC], captures, out);
    return;
  }
  // A parameter never captures an empty segment.
  if (seg !== '') collect(parts, segs, index + 1, [...ranks, PARAM], [...captures, { name: part.text, raw: seg }], out);
}

function compareRanks(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return a.length - b.length;
}

function bestFor(routes: readonly Route[], method: HTTPMethod, path: string): Expected | null {
  const segs = path === '/' ? [] : path.slice(1).split('/');
  let best: { route: Route; ranks: readonly number[]; captures: readonly Capture[] } | null = null;
  for (const route of routes) {
    if (route.method !== method) continue;
    const hits: { ranks: readonly number[]; captures: readonly Capture[] }[] = [];
    collect(route.parts, segs, 0, [], [], hits);
    for (const hit of hits) {
      if (best === null || compareRanks(hit.ranks, best.ranks) < 0) best = { route, ...hit };
    }
  }
  return best === null ? null : { value: `${best.route.method} ${best.route.pattern}`, captures: best.captures };
}

/** Reference lookup: the method itself first, then HEAD falls back to GET. */
function reference(routes: readonly Route[], method: HTTPMethod, path: string): Expected | null {
  return bestFor(routes, method, path) ?? (method === 'HEAD' ? bestFor(routes, 'GET', path) : null);
}

/** Same shape the router exposes through `matchInto`, so the two sides compare directly. */
function probe(router: RadixRouter<string>, method: HTTPMethod, path: string): Expected | null {
  const state = router.createState();
  if (!router.matchInto(method, path, state)) return null;
  const captures: Capture[] = [];
  for (let i = 0; i < state.count; i += 1) {
    const name = state.names[i];
    // Read by index: a route may repeat a name across a parameter and a wildcard, and `rawParam` would return the first.
    if (name !== undefined) captures.push({ name, raw: path.slice(state.starts[i] ?? 0, state.ends[i] ?? 0) });
  }
  return { value: state.value ?? '', captures };
}

function build(routes: readonly Route[], options?: { cacheSize: number }): RadixRouter<string> {
  const router = new RadixRouter<string>(options);
  for (const route of routes) router.insert(route.method, route.pattern, `${route.method} ${route.pattern}`);
  return router;
}

function asMethod(value: string): HTTPMethod {
  return value as HTTPMethod;
}

// Generators. Words include `__proto__` and `constructor` on purpose: plain data in a path, refused as the name of a capture.
const methodArb = fc.constantFrom<HTTPMethod>('GET', 'POST', 'HEAD', 'PUT');
const staticWordArb = fc.constantFrom('a', 'b', 'ab', '__proto__', 'constructor', 'toString', '');
const validNameArb = fc.constantFrom('id', 'x', 'toString', 'hasOwnProperty');
const paramNameArb = fc.oneof({ weight: 6, arbitrary: validNameArb }, { weight: 1, arbitrary: fc.constantFrom(...RESERVED) });
const wildNameArb = fc.constantFrom('', 'rest', '', 'rest', '__proto__');

const routeArb: fc.Arbitrary<Route> = fc
  .record({
    method: methodArb,
    segments: fc.array(
      fc.oneof(
        staticWordArb,
        paramNameArb.map((name) => `:${name}`),
      ),
      { maxLength: 3 },
    ),
    wild: fc.option(wildNameArb, { nil: undefined }),
  })
  .map(({ method, segments, wild }) => {
    const all = wild === undefined ? segments : [...segments, `*${wild}`];
    return toRoute(method, `/${all.join('/')}`);
  });

const routesArb = fc.array(routeArb, { minLength: 1, maxLength: 6 });

/** Well-formed percent-encoded segment, or one of the words the routes use. */
const pathSegmentArb = fc.oneof(
  staticWordArb,
  fc.string({ unit: 'grapheme', maxLength: 4 }).map((value) => encodeURIComponent(value)),
);
const pathArb = fc.array(pathSegmentArb, { maxLength: 4 }).map((segs) => `/${segs.join('/')}`);

const fillArb = fc.oneof(
  staticWordArb,
  fc.string({ unit: 'grapheme', maxLength: 3 }).map((value) => encodeURIComponent(value)),
  fc.constant('a/b'),
);

/**
 * Near misses of the registered patterns: the pattern filled in, then with a trailing, dropped or extra segment.
 * Uniform paths almost never hit a boundary like `/a/` against `/a`, so the matching properties need these.
 */
function pathNearArb(routes: readonly Route[]): fc.Arbitrary<string> {
  return fc
    .record({
      pattern: fc.constantFrom(...routes.map((route) => route.pattern)),
      fills: fc.array(fillArb, { maxLength: 4 }),
      mutation: fc.constantFrom('none', 'trailing', 'drop', 'extra'),
    })
    .map(({ pattern, fills, mutation }) => {
      const segs = parsePattern(pattern).map((part, index) => {
        if (part.kind === STATIC) return part.text;
        return fills[index] ?? (part.kind === PARAM ? 'v' : '');
      });
      if (mutation === 'trailing') segs.push('');
      if (mutation === 'drop') segs.pop();
      if (mutation === 'extra') segs.push('a');
      return `/${segs.join('/')}`;
    });
}

/** A route set with one lookup: a path (uniform or near a pattern) and a method. */
const scenarioArb = routesArb.chain((routes) =>
  fc.record({
    routes: fc.constant(routes),
    path: fc.oneof(pathArb, pathNearArb(routes)),
    method: methodArb,
  }),
);

/** Anything at all, including malformed percent-encoding and lone surrogates. */
const hostilePathArb = fc.oneof(
  fc.string({ unit: 'binary', maxLength: 16 }),
  fc
    .array(
      fc.constantFrom(
        '/',
        '%',
        '%2F',
        '%2f',
        '%5C',
        '%00',
        '%E0',
        '%C3',
        '%',
        '..',
        '\\',
        '\u0000',
        '\uD800',
        '\uDFFF',
        '?',
        '#',
        ':',
        '*',
        'a',
        '__proto__',
        'constructor',
      ),
      { maxLength: 12 },
    )
    .map((parts) => parts.join('')),
);

const SEARCH = { numRuns: 200 };

describe('RadixRouter — property tests against a reference matcher', () => {
  it('never throws on hostile paths except a URIError from malformed percent-encoding', async () => {
    await fc.assert(
      fc.property(routesArb, hostilePathArb, methodArb, (routes, path, method) => {
        const router = build(acceptInOrder(routes));
        // `match` decodes captured parameters, so a malformed capture throws URIError (the app maps it to 400).
        // Nothing else may throw, and `allowedMethods` never decodes at all.
        try {
          router.match(method, path);
        } catch (error) {
          expect(error).toBeInstanceOf(URIError);
        }
        expect(() => router.allowedMethods(path)).not.toThrow();
      }),
      SEARCH,
    );
  });

  it('matches exactly the routes the reference matcher accepts, with the same captures', async () => {
    await fc.assert(
      fc.property(scenarioArb, ({ routes, path, method }) => {
        const accepted = acceptInOrder(routes);
        const expected = reference(accepted, method, path);
        for (const router of [build(accepted, { cacheSize: 0 }), build(accepted)]) {
          // Twice: the second lookup of a cached path must agree with the first.
          expect(probe(router, method, path)).toEqual(expected);
          expect(probe(router, method, path)).toEqual(expected);
        }
      }),
      SEARCH,
    );
  });

  it('predicts registration conflicts and duplicates from the pattern shapes alone', async () => {
    await fc.assert(
      fc.property(routesArb, (routes) => {
        const router = new RadixRouter<string>();
        const accepted: Route[] = [];
        for (const route of routes) {
          const expectedReject =
            hasOwnDuplicateParam(route.parts) ||
            hasReservedName(route.parts) ||
            accepted.some((other) => other.method === route.method && blocks(other.parts, route.parts));
          let rejected = false;
          try {
            router.insert(route.method, route.pattern, route.pattern);
          } catch {
            rejected = true;
          }
          expect(rejected, `route ${route.method} ${route.pattern}`).toBe(expectedReject);
          if (!rejected) accepted.push(route);
        }
        expect(router.size).toBe(accepted.length);
      }),
      SEARCH,
    );
  });

  it('gives the same result whatever the registration order of an accepted set', async () => {
    // Which of two conflicting routes wins depends on order, so only the accepted set is shuffled.
    // Accepted routes do not conflict, so any order of them must be accepted in full.
    const orderedArb = scenarioArb.chain((scenario) => {
      const accepted = acceptInOrder(scenario.routes);
      return fc
        .shuffledSubarray(accepted, { minLength: accepted.length, maxLength: accepted.length })
        .map((shuffled) => ({ ...scenario, accepted, shuffled }));
    });
    await fc.assert(
      fc.property(orderedArb, ({ accepted, shuffled, path, method }) => {
        const reordered = acceptInOrder(shuffled);
        expect(reordered.length).toBe(accepted.length);
        const forward = build(accepted);
        const backward = build(reordered);
        expect(backward.size).toBe(forward.size);
        expect(probe(backward, method, path)).toEqual(probe(forward, method, path));
      }),
      SEARCH,
    );
  });

  it('keeps cached results in step with inserts and removes that follow a lookup', async () => {
    await fc.assert(
      fc.property(scenarioArb, fc.integer({ min: 0, max: 6 }), ({ routes, path, method }, split) => {
        const accepted = acceptInOrder(routes);
        const head = accepted.slice(0, split);
        const router = build(head);
        // Warm the cache for the path and the other methods before changing the routes.
        for (const probeMethod of ['GET', 'HEAD', method] as const) probe(router, probeMethod, path);
        for (const route of accepted.slice(split))
          router.insert(route.method, route.pattern, `${route.method} ${route.pattern}`);
        expect(probe(router, method, path)).toEqual(reference(accepted, method, path));
        const removed = accepted.filter((_, index) => index % 2 === 0);
        for (const route of removed) router.remove(route.method, route.pattern);
        const remaining = accepted.filter((route) => !removed.includes(route));
        expect(probe(router, method, path)).toEqual(reference(remaining, method, path));
        expect(router.size).toBe(remaining.length);
      }),
      SEARCH,
    );
  });

  it('reports HEAD through GET and 405 candidates by method, as the reference does', async () => {
    await fc.assert(
      fc.property(scenarioArb, ({ routes, path }) => {
        const accepted = acceptInOrder(routes);
        const router = build(accepted);
        const methods: HTTPMethod[] = ['GET', 'POST', 'HEAD', 'PUT', 'DELETE'];
        for (const method of methods) {
          expect(router.match(method, path) !== null).toBe(reference(accepted, method, path) !== null);
        }
        const expectedAllowed = (['GET', 'POST', 'HEAD', 'PUT'] as const).filter(
          (method) => bestFor(accepted, method, path) !== null,
        );
        expect([...router.allowedMethods(path)].sort()).toEqual([...expectedAllowed].sort());
      }),
      SEARCH,
    );
  });

  it('round-trips a parameter value through encodeURIComponent, keeping encoded separators encoded', async () => {
    await fc.assert(
      fc.property(validNameArb, fc.string({ unit: 'grapheme', minLength: 1, maxLength: 12 }), (name, value) => {
        const router = new RadixRouter<string>();
        router.insert('GET', `/users/:${name}`, 'user');
        const match = router.match('GET', `/users/${encodeURIComponent(value)}`);
        expect(match).not.toBeNull();
        // `/`, `\` and NUL stay percent-encoded on purpose: a captured value must not turn into a path.
        const expected = value.replace(/[/\\\u0000]/g, (char) => encodeURIComponent(char));
        expect(Object.getOwnPropertyDescriptor(match?.params ?? {}, name)?.value).toBe(expected);
      }),
      SEARCH,
    );
  });

  it('treats arbitrary method and parameter names as plain data', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 10 }), (method) => {
        fc.pre(method !== 'HEAD' && method !== 'GET');
        const router = new RadixRouter<string>();
        router.insert(asMethod(method), '/:toString/:hasOwnProperty', 'hit');
        const match = router.match(asMethod(method), '/a/b');
        expect(match?.value).toBe('hit');
        expect(Object.getOwnPropertyDescriptor(match?.params ?? {}, 'toString')?.value).toBe('a');
        expect(Object.getOwnPropertyDescriptor(match?.params ?? {}, 'hasOwnProperty')?.value).toBe('b');
        expect(router.match('GET', '/a/b')).toBeNull();
      }),
      SEARCH,
    );
  });

  it('refuses every reserved capture name wherever it is in the pattern', () => {
    fc.assert(
      fc.property(fc.constantFrom(...RESERVED), fc.constantFrom(':', '*'), fc.array(staticWordArb, { maxLength: 3 }), (name, mark, before) => {
        const router = new RadixRouter<string>();
        expect(() => router.insert('GET', `/${[...before, mark + name].join('/')}`, 'x')).toThrow(/reserved or malformed/);
        expect(router.size).toBe(0);
        expect(router.allowedMethods(`/${[...before, 'x'].join('/')}`)).toEqual([]);
      }),
      SEARCH,
    );
  });
});

import { describe, expect, it } from 'vitest';
import type { InferRouteOutput, RouteSchema } from '../types.js';

/** Exact type equality (fails on `any`, unions widened to supersets, etc.). */
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** The handler-output rule as written before the plain-object fast path (reference). */
type Reference<TResult> = [Extract<Awaited<TResult>, Response>] extends [never]
  ? Awaited<TResult> extends void
    ? undefined
    : Awaited<TResult>
  : unknown;

type Output<TResult> = InferRouteOutput<RouteSchema, TResult>;
type SameAsReference<TCases extends readonly unknown[]> = { [K in keyof TCases]: Equal<Output<TCases[K]>, Reference<TCases[K]>> };
type AllTrue<T extends readonly boolean[]> = T[number] extends true ? true : false;

interface User {
  id: string;
}

type Cases = [
  { route: number },
  { a: 1 } | { b: 2 },
  { a?: string },
  {},
  object,
  { readonly [key: string]: number },
  Record<string, unknown>,
  { then?: number },
  { then: undefined },
  { then: () => void },
  { then: never },
  { nested: { then: () => void } },
  PromiseLike<number>,
  Promise<{ a: 1 }>,
  Promise<void>,
  Promise<Response>,
  { a: 1 } | Promise<{ b: 2 }>,
  User,
  { a: 1 } & User,
  Date,
  Map<string, number>,
  string[],
  [1, 2],
  string,
  'literal',
  { a: 1 } | string,
  void,
  undefined,
  { a: 1 } | undefined,
  { a: 1 } | void,
  Response,
  { a: 1 } | Response,
  never,
  // `any` (a handler typed loosely) must keep yielding `unknown`.
  any,
];

describe('InferRouteOutput (handler output without a response schema)', () => {
  it('matches the reference rule for every kind of handler result', () => {
    const same: AllTrue<SameAsReference<Cases>> = true;
    expect(same).toBe(true);
  });

  it('keeps the observable results: literal objects as is, void → undefined, Response → unknown', () => {
    const literal: Equal<Output<{ route: number }>, { route: number }> = true;
    const awaited: Equal<Output<Promise<{ a: 1 }>>, { a: 1 }> = true;
    const empty: Equal<Output<void>, undefined> = true;
    const throws: Equal<Output<never>, undefined> = true;
    const raw: Equal<Output<Response>, unknown> = true;
    expect([literal, awaited, empty, throws, raw]).toEqual([true, true, true, true, true]);
  });
});

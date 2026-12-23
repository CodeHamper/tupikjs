/** Which calls of a method fail: the n-th (1-based), several of them, or every one. */
export type FaultCalls = number | readonly number[] | 'all';

export interface FaultRule {
  readonly calls: FaultCalls;
  /**
   * `'before'` (default): the call fails and nothing reaches the target. `'after'`: the target does the work and
   * then the call fails, as when a write lands and its answer is lost.
   */
  readonly when?: 'before' | 'after';
  /** What the call throws. Default: an `Error` naming the method and the call. */
  readonly error?: unknown;
}

/** Names of the methods of `T` (optional ones included). */
export type MethodOf<T> = { [K in keyof T]-?: NonNullable<T[K]> extends (...args: never[]) => unknown ? K : never }[keyof T] & string;

export type FaultPlan<T> = { readonly [K in MethodOf<T>]?: FaultCalls | FaultRule };

export interface FaultyTarget<T> {
  /** Same interface as the target: hand it to the code under test. */
  readonly target: T;
  /** How many times the code under test called `method`, failed calls included. */
  calls(method: MethodOf<T>): number;
}

function toRule(method: string, fault: FaultCalls | FaultRule): FaultRule {
  const rule: FaultRule = typeof fault === 'object' && 'calls' in fault ? fault : { calls: fault };
  if (rule.calls === 'all') return rule;
  for (const call of typeof rule.calls === 'number' ? [rule.calls] : rule.calls) {
    if (!Number.isInteger(call) || call < 1) throw new RangeError(`injectFaults: ${method}: calls are counted from 1, received ${call}`);
  }
  return rule;
}

function fails({ calls }: FaultRule, call: number): boolean {
  return calls === 'all' || (typeof calls === 'number' ? calls === call : calls.includes(call));
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof value === 'object' && value !== null && typeof (value as { then?: unknown }).then === 'function';
}

/**
 * Wraps an object (a store, a client) so that chosen calls fail: `injectFaults(store, { increment: 3 })` makes the
 * third `increment` throw. The rest goes to `target` unchanged. Only calls made through the returned `target` count,
 * not the ones the object makes to itself. An `async` method rejects; any other throws.
 */
export function injectFaults<T extends object>(target: T, faults: FaultPlan<T>): FaultyTarget<T> {
  const rules = new Map<PropertyKey, FaultRule>();
  for (const [method, fault] of Object.entries<FaultCalls | FaultRule | undefined>(faults)) {
    if (typeof target[method as keyof T] !== 'function') throw new TypeError(`injectFaults: the target has no method "${method}"`);
    if (fault !== undefined) rules.set(method, toRule(method, fault));
  }
  const counts = new Map<PropertyKey, number>();

  const proxy = new Proxy(target, {
    get(object, key) {
      const member: unknown = object[key as keyof T];
      if (typeof member !== 'function') return member;
      return (...args: unknown[]): unknown => {
        const call = (counts.get(key) ?? 0) + 1;
        counts.set(key, call);
        // Applied to the object itself: private fields are not reachable through a proxy.
        const invoke = (): unknown => member.apply(object, args);
        const rule = rules.get(key);
        if (rule === undefined || !fails(rule, call)) return invoke();
        const error = 'error' in rule ? rule.error : new Error(`injected fault: ${String(key)} call ${call}`);
        const fail = (): never => {
          throw error;
        };
        if (rule.when === 'after') {
          const result = invoke();
          return isThenable(result) ? result.then(fail) : fail();
        }
        return member.constructor.name === 'AsyncFunction' ? Promise.reject(error) : fail();
      };
    },
  });
  return { target: proxy, calls: (method) => counts.get(method) ?? 0 };
}

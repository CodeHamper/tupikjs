import type { EnvDefinition, EnvShape, EnvValues } from './env.js';
import type { EnvField } from './fields.js';

/** What one public variable can be: a value JSON writes as it is. */
type PublicValue = string | number | boolean;

/** The listed variables of a parsed env, without the ones that have no value. */
export type PublicEnv<TShape extends EnvShape, TKey extends keyof TShape> = Readonly<{ [TName in TKey]: EnvValues<TShape>[TName] }>;

function typeName(value: unknown): string {
  if (Array.isArray(value)) return 'an array';
  if (value === null) return 'null';
  const type = typeof value;
  return type === 'object' ? 'an object' : `a ${type}`;
}

/**
 * The variables the browser may know, picked by name from a parsed env: the body of a `/config.json` route, or the
 * props of an island. The values are read when this runs, so a build that calls it per request (or at startup) can
 * be promoted from staging to production as it is, each environment answering with its own values.
 *
 * Only the names listed are copied, and each one is checked: a name `defineEnv` does not declare, a `secret()`, a
 * binding or a value that is not a string, a number or a boolean throws, naming the variable and never its value.
 * A variable without a value (an `optional` one that is missing) is left out. A variable declared with a schema of
 * your own carries no kind, so nothing marks it as a secret: declare secrets with `secret()`.
 */
export function publicEnv<TShape extends EnvShape, const TKey extends keyof TShape & string>(
  definition: EnvDefinition<TShape>,
  env: EnvValues<TShape>,
  keys: readonly TKey[],
): PublicEnv<TShape, TKey> {
  if (!Array.isArray(keys)) throw new TypeError('publicEnv: pass the names of the public variables as an array');
  const shape = definition.shape;
  const values: Record<string, PublicValue> = {};
  for (const key of keys as readonly string[]) {
    const schema = Object.hasOwn(shape, key) ? shape[key] : undefined;
    if (schema === undefined) throw new TypeError(`publicEnv: ${key} is not declared in defineEnv`);
    const kind = (schema as Partial<EnvField<unknown>>).kind;
    if (kind === 'secret') throw new TypeError(`publicEnv: ${key} is declared with secret(), so it cannot be public`);
    if (kind === 'binding') throw new TypeError(`publicEnv: ${key} is a binding, so it cannot be public`);
    // Own properties only, as `parse` wrote them.
    const value: unknown = Object.hasOwn(env, key) ? (env as Readonly<Record<string, unknown>>)[key] : undefined;
    if (value === undefined) continue;
    if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError(`publicEnv: ${key} is a number that JSON cannot write`);
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
      throw new TypeError(`publicEnv: ${key} is ${typeName(value)}; only a string, a number or a boolean can be public`);
    }
    Object.defineProperty(values, key, { value, enumerable: true });
  }
  // `values` holds the validated output of each listed key, which is what the mapped type says.
  return Object.freeze(values) as PublicEnv<TShape, TKey>;
}

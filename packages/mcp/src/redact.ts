import type { ClassPaths, DataClass } from '@tupik/core';
import type { McpRoute } from './tools.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Copy of `value` without `path` (arrays transparent); `true` in `removed` when something went. */
function omit(value: unknown, path: readonly string[], removed: { found: boolean }): unknown {
  if (Array.isArray(value)) return value.map((item) => omit(item, path, removed));
  const [head, ...rest] = path;
  if (head === undefined || !isRecord(value) || !Object.hasOwn(value, head)) return value;
  if (rest.length === 0) {
    removed.found = true;
    const { [head]: _dropped, ...kept } = value;
    return kept;
  }
  return { ...value, [head]: omit(value[head], rest, removed) };
}

const MODEL_CLASSES: readonly DataClass[] = ['secret', 'health', 'pii'];

/**
 * Classified paths for a reply status. A status the contract does not declare
 * gets the union of every declared status, so an unexpected status never
 * releases a field the model may not see (fail closed).
 */
function classesFor(route: McpRoute, status: number): ClassPaths {
  const response = route.meta.dataClasses.response ?? {};
  const declared = response[status];
  if (declared !== undefined) return declared;
  const union: { [TClass in DataClass]?: string[] } = {};
  for (const paths of Object.values(response)) {
    for (const dataClass of MODEL_CLASSES) for (const path of paths[dataClass] ?? []) (union[dataClass] ??= []).push(path);
  }
  return union;
}

/**
 * Removes the classified fields the model may not see: `secret` always,
 * `pii`/`health` unless `allowed`. Returns the data and the removed fields.
 */
export function redact(route: McpRoute, status: number, data: unknown, allowed: ReadonlySet<DataClass>): { readonly data: unknown; readonly removed: string[] } {
  const classes = classesFor(route, status);
  const removed = new Set<string>();
  let value = data;
  for (const dataClass of MODEL_CLASSES) {
    if (dataClass !== 'secret' && allowed.has(dataClass)) continue;
    for (const path of classes[dataClass] ?? []) {
      const flag = { found: false };
      value = omit(value, path.split('.'), flag);
      if (flag.found) removed.add(`${path} (${dataClass})`);
    }
  }
  return { data: value, removed: [...removed].sort() };
}

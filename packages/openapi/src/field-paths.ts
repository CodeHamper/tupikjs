import type { StandardSchemaV1 } from '@tupik/core';

type Node = Record<string, unknown>;

const isNode = (value: unknown): value is Node => (typeof value === 'object' && value !== null) || typeof value === 'function';

/** The same structure the core walks to find data classes (`data-classes.ts`), so both name a field with the same path. */
const FIELD_KEYS = ['shape', 'entries', 'properties'] as const;
const ANY_KEY_CHILDREN = ['keyType', 'valueType', 'key', 'value', 'catchall', 'additionalProperties'] as const;
const TRANSPARENT_CHILDREN = [
  'element', 'item', 'items', 'prefixItems', 'rest', 'wrapped', 'innerType', 'in', 'out', 'left', 'right',
  'options', 'anyOf', 'oneOf', 'allOf', 'pipe', 'jsonSchema',
] as const;
const ANY_KEY = '*';

const join = (path: string, name: string): string => (path === '' ? name : `${path}.${name}`);

/** A path of the schema facts (`tags[].label`, `[].id`) as the data classes write it: arrays are transparent. */
export function classPath(path: string): string {
  return path.replaceAll('[]', '').replace(/^\./, '');
}

/**
 * Every field path that can be read from the structure of `schema` (Zod 4, Valibot, the builders of
 * `@tupik/schema`, JSON Schema), in the syntax of the data classes: `email`, `tags.label`, `settings.*.token`.
 * Empty for an opaque schema. Used to tell a field that lost its class from a field that was removed.
 */
export function fieldPaths(schema: StandardSchemaV1 | Node): Set<string> {
  const found = new Set<string>();
  const walk = (node: unknown, path: string, root: unknown, stack: Set<unknown>): void => {
    if (!isNode(node) || stack.has(node)) return;
    if (path !== '') found.add(path);
    stack.add(node);
    const definition = (node['_zod'] as Node | undefined)?.['def'];
    const source = isNode(definition) ? definition : node;
    for (const key of [...FIELD_KEYS, 'patternProperties'] as const) {
      const fields = source[key];
      if (!isNode(fields)) continue;
      for (const [name, child] of Object.entries(fields)) walk(child, join(path, key === 'patternProperties' ? ANY_KEY : name), root, stack);
    }
    for (const key of ANY_KEY_CHILDREN) for (const child of [source[key]].flat()) walk(child, join(path, ANY_KEY), root, stack);
    for (const key of TRANSPARENT_CHILDREN) {
      for (const child of [source[key]].flat()) walk(child, path, key === 'jsonSchema' ? child : root, stack);
    }
    // `lazy` schemas: the getter returns the schema (`stack` cuts the recursion).
    const getter = source['getter'];
    if (typeof getter === 'function') walk((getter as () => unknown)(), path, root, stack);
    const ref = source['$ref'];
    if (typeof ref === 'string' && ref.startsWith('#/')) {
      const target = ref.slice(2).split('/').reduce<unknown>((at, part) => (isNode(at) ? at[part.replace(/~1/g, '/').replace(/~0/g, '~')] : undefined), root);
      walk(target, path, root, stack);
    }
    stack.delete(node);
  };
  walk(schema, '', schema, new Set());
  return found;
}

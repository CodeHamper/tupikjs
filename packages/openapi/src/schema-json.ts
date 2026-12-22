import { schemaDataClasses } from '@tupik/core';
import type { ClassPaths, DataClass, StandardSchemaV1 } from '@tupik/core';

export type JsonSchemaObject = Record<string, unknown>;
export type SchemaConverter = (schema: StandardSchemaV1) => JsonSchemaObject;

/** `input` for request slots, `output` for responses (Standard JSON Schema directions). */
export type SchemaDirection = 'input' | 'output';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * JSON Schema a schema carries itself: a `jsonSchema` property (e.g.
 * `@tupik/schema`) or Standard JSON Schema (`~standard.jsonSchema[direction]`,
 * exposed by recent Zod, Valibot and ArkType). `undefined` when neither exists.
 */
export function ownJsonSchema(schema: StandardSchemaV1, direction: SchemaDirection): JsonSchemaObject | undefined {
  const own = (schema as { jsonSchema?: unknown }).jsonSchema;
  if (isRecord(own)) return own;
  // Not every value in a slot is a Standard Schema (a plain object, for instance): those have no JSON Schema.
  const standard = schema['~standard'] as { jsonSchema?: Partial<Record<SchemaDirection, (options: { target: string }) => unknown>> } | undefined;
  const converted = standard?.jsonSchema?.[direction]?.({ target: 'draft-2020-12' });
  return isRecord(converted) ? converted : undefined;
}

/** `converter` first (explicit choice), then the schema's own JSON Schema. */
export function jsonSchemaOf(
  schema: StandardSchemaV1,
  direction: SchemaDirection,
  converter: SchemaConverter | undefined,
): JsonSchemaObject | undefined {
  return converter === undefined ? ownJsonSchema(schema, direction) : converter(schema);
}

const BRANCH_KEYS = ['anyOf', 'oneOf', 'allOf'] as const;

/** Nodes reached by one path segment: object properties, seen through arrays and union branches. */
function childNodes(node: JsonSchemaObject, segment: string): JsonSchemaObject[] {
  if (isRecord(node['items'])) return childNodes(node['items'], segment);
  const branches = BRANCH_KEYS.flatMap((key) => {
    const value = node[key];
    return Array.isArray(value) ? value.filter(isRecord) : [];
  });
  if (branches.length > 0) return branches.flatMap((branch) => childNodes(branch, segment));
  const properties = node['properties'];
  const child = isRecord(properties) ? properties[segment] : undefined;
  return isRecord(child) ? [child] : [];
}

/** Annotations that carry sample values: a `secret` field must not publish them in the document. */
const VALUE_ANNOTATIONS = ['default', 'examples', 'example'] as const;

function markPath(root: JsonSchemaObject, path: string, dataClass: DataClass): void {
  let nodes = [root];
  for (const segment of path.split('.')) nodes = nodes.flatMap((node) => childNodes(node, segment));
  for (const node of nodes) {
    node['x-data-class'] = dataClass;
    if (dataClass === 'secret') for (const key of VALUE_ANNOTATIONS) delete node[key];
  }
}

/**
 * Copy of `json` with `x-data-class` on every field `classes` names, and
 * without `default`/`examples`/`example` on `secret` fields (the schema's own
 * JSON Schema object is never mutated). `$ref` targets are not
 * followed; classify the referenced schema itself instead.
 */
export function annotateDataClasses(json: JsonSchemaObject, classes: ClassPaths): JsonSchemaObject {
  const entries = Object.entries(classes) as [DataClass, readonly string[]][];
  if (entries.length === 0) return json;
  const copy = structuredClone(json);
  for (const [dataClass, paths] of entries) {
    for (const path of paths) markPath(copy, path, dataClass);
  }
  return copy;
}

/** JSON Schema of `schema` with its data classes, or `undefined` when it cannot be converted. */
export function classifiedJsonSchema(
  schema: StandardSchemaV1,
  direction: SchemaDirection,
  converter: SchemaConverter | undefined,
): JsonSchemaObject | undefined {
  const json = jsonSchemaOf(schema, direction, converter);
  return json === undefined ? undefined : annotateDataClasses(json, schemaDataClasses(schema));
}

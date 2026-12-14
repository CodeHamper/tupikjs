import { LineCounter, isMap, isNode, isScalar, parseDocument as parseYaml, visit } from 'yaml';

/** A frontmatter value: a YAML 1.2 core scalar, a list, or a map of such values. */
export type FrontmatterValue = string | number | boolean | null | readonly FrontmatterValue[] | FrontmatterMap;

export interface FrontmatterMap {
  readonly [key: string]: FrontmatterValue;
}

export interface ParsedDocument {
  readonly data: Record<string, FrontmatterValue>;
  readonly body: string;
}

/** Most aliases (`*name`) one frontmatter may expand: enough for a shared list, small enough to stop an expansion bomb. */
const MAX_ALIASES = 20;
/** The block between the two `---` lines starts on the second line of the file. */
const FIRST_LINE = 2;

function fail(file: string, line: number, message: string): never {
  throw new Error(`${file}:${line}: ${message}`);
}

/**
 * Parses the YAML of a frontmatter block with the YAML 1.2 core schema, so `yes`, `no` and `on` stay strings and dates
 * such as `2026-12-09` stay strings too (schemas match them with regular expressions). Rejected, with file and line:
 * any syntax error, duplicate keys, explicit tags (`!!binary`, `!custom`), keys that are not strings, the key
 * `__proto__`, `.inf` and `.nan`, more than MAX_ALIASES aliases, and a top level that is not a map.
 */
function checkedYaml(text: string, file: string, firstLine: number, keys: string): { readonly doc: ReturnType<typeof parseYaml>; readonly lineAt: (offset: number | undefined) => number } {
  const lines = new LineCounter();
  const doc = parseYaml(text, {
    schema: 'core',
    version: '1.2',
    merge: false,
    uniqueKeys: true,
    prettyErrors: false,
    lineCounter: lines,
  });
  const lineAt = (offset: number | undefined): number => firstLine + lines.linePos(offset ?? 0).line - 1;
  const [problem] = doc.errors;
  if (problem !== undefined) fail(file, lineAt(problem.pos[0]), problem.message);
  const [warning] = doc.warnings;
  if (warning !== undefined) fail(file, lineAt(warning.pos[0]), warning.message);

  visit(doc, {
    // One visitor for every node: a `Scalar` visitor would replace this one for scalars, so the number check lives here.
    Node(_key, node) {
      if (node.tag !== undefined) fail(file, lineAt(node.range?.[0]), `YAML tags are not allowed (${node.tag})`);
      if (isScalar(node) && typeof node.value === 'number' && !Number.isFinite(node.value)) {
        fail(file, lineAt(node.range?.[0]), '.inf and .nan are not allowed');
      }
    },
    Pair(_key, pair) {
      const key = pair.key;
      const start = isNode(key) ? key.range?.[0] : undefined;
      if (!isScalar(key) || typeof key.value !== 'string') fail(file, lineAt(start), `${keys} must be strings`);
      if (key.value === '__proto__') fail(file, lineAt(start), 'key "__proto__" is not allowed');
    },
  });

  return { doc, lineAt };
}

function parseYamlMap(text: string, file: string): Record<string, FrontmatterValue> {
  const { doc, lineAt } = checkedYaml(text, file, FIRST_LINE, 'frontmatter keys');
  if (doc.contents === null) return {};
  if (!isMap(doc.contents)) fail(file, lineAt(doc.contents.range?.[0]), 'the frontmatter must be a map of "key: value" fields');
  let value: unknown;
  try {
    value = doc.toJS({ maxAliasCount: MAX_ALIASES, mapAsMap: true });
  } catch (error) {
    fail(file, FIRST_LINE, error instanceof Error ? error.message : String(error));
  }
  return plainMap(value, file);
}

/** Turns the Maps and arrays of `toJS` into plain objects and arrays; anything else is not a frontmatter value. */
function plainMap(value: unknown, file: string): Record<string, FrontmatterValue> {
  if (!(value instanceof Map)) throw new Error(`${file}: unsupported frontmatter value`);
  return Object.fromEntries(Array.from(value, ([key, item]) => [String(key), plainValue(item, file)]));
}

function plainValue(value: unknown, file: string): FrontmatterValue {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map((item: unknown) => plainValue(item, file));
  if (value instanceof Map) return plainMap(value, file);
  throw new Error(`${file}: unsupported frontmatter value`);
}

/**
 * Parses a whole YAML file (a data file, not a frontmatter block) under the same rules as the frontmatter: YAML 1.2
 * core, no tags, no duplicate or non-string keys, no `.inf`/`.nan`, bounded aliases. The top level may be a map, a
 * list or a scalar; errors carry the file and the line.
 */
export function parseYamlData(text: string, file: string): FrontmatterValue {
  const { doc } = checkedYaml(text.replace(/^\uFEFF/, ''), file, 1, 'keys');
  if (doc.contents === null) return null;
  let value: unknown;
  try {
    value = doc.toJS({ maxAliasCount: MAX_ALIASES, mapAsMap: true });
  } catch (error) {
    fail(file, 1, error instanceof Error ? error.message : String(error));
  }
  return plainValue(value, file);
}

/**
 * Splits a Markdown file into its `---` frontmatter and body. The frontmatter is YAML 1.2 core (see `parseYamlMap` for
 * what is refused); a syntax error throws with the file and the line.
 */
export function parseDocument(source: string, file: string): ParsedDocument {
  const lines = source.replace(/^﻿/, '').split(/\r\n|\n|\r/);
  if (lines[0]?.trimEnd() !== '---') return { data: {}, body: lines.join('\n') };
  const end = lines.findIndex((line, index) => index > 0 && line.trimEnd() === '---');
  if (end === -1) return fail(file, 1, 'the frontmatter block is not closed with "---"');
  return { data: parseYamlMap(lines.slice(1, end).join('\n'), file), body: lines.slice(end + 1).join('\n') };
}

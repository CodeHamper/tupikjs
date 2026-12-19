import { visitorKeys } from 'oxc-parser';
import type { CallExpression, Expression, Node, ObjectExpression, ObjectProperty, PropertyKey } from 'oxc-parser';

/** Child nodes of `node`, in source order (driven by Oxc's `visitorKeys`). */
export function children(node: Node): Node[] {
  const keys = visitorKeys[node.type] ?? [];
  // Visitor keys name the AST fields of this node type; reading them by name needs an index signature.
  const record = node as unknown as Record<string, unknown>;
  const out: Node[] = [];
  for (const key of keys) {
    const value = record[key];
    if (Array.isArray(value)) {
      for (const item of value) if (isNode(item)) out.push(item);
    } else if (isNode(value)) out.push(value);
  }
  return out;
}

function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string';
}

/**
 * Children that are values: drops the name of `a.name` and the key of
 * `{ key: value }` (unless computed), so an identifier visited is a read.
 */
function valueChildren(node: Node): Node[] {
  if (node.type === 'MemberExpression' && !node.computed) return [node.object];
  if ((node.type === 'Property' || node.type === 'PropertyDefinition' || node.type === 'MethodDefinition') && !node.computed) {
    return children(node).filter((child) => child !== node.key);
  }
  return children(node);
}

/**
 * Depth-first walk. `visit` returns `false` to skip the node's children;
 * `ancestors` is the path from the root (nearest parent last). With
 * `valuesOnly`, property names and non-computed keys are not visited.
 */
export function walk(
  root: Node,
  visit: (node: Node, ancestors: readonly Node[]) => boolean | void,
  valuesOnly = false,
): void {
  const ancestors: Node[] = [];
  const step = (node: Node): void => {
    if (visit(node, ancestors) === false) return;
    ancestors.push(node);
    for (const child of valuesOnly ? valueChildren(node) : children(node)) step(child);
    ancestors.pop();
  };
  step(root);
}

/** Every node under `root` (inclusive) matching `predicate`. */
export function findAll<T extends Node>(root: Node, predicate: (node: Node) => node is T): T[] {
  const found: T[] = [];
  walk(root, (node) => {
    if (predicate(node)) found.push(node);
  });
  return found;
}

const WRAPPERS = new Set(['AwaitExpression', 'TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression', 'TSTypeAssertion', 'ParenthesizedExpression', 'ChainExpression']);

/** Strips `await`, TS casts, `!`, parentheses and optional chains. */
export function unwrap(node: Node): Node {
  let current = node;
  while (WRAPPERS.has(current.type)) {
    const inner = 'expression' in current ? current.expression : 'argument' in current ? current.argument : undefined;
    if (!inner || typeof inner !== 'object' || !isNode(inner)) return current;
    current = inner;
  }
  return current;
}

/** Static string value of a string literal or an expression-free template. */
export function stringValue(node: Node | null | undefined): string | undefined {
  if (!node) return undefined;
  const target = unwrap(node);
  if (target.type === 'Literal' && typeof target.value === 'string') return target.value;
  if (target.type === 'TemplateLiteral' && target.expressions.length === 0) return target.quasis.map((q) => q.value.cooked ?? q.value.raw).join('');
  return undefined;
}

/** Name of a property key (`a`, `'a'`, `"a"`); `undefined` for computed non-literal keys. */
export function keyName(key: PropertyKey): string | undefined {
  if (key.type === 'Identifier') return key.name;
  return stringValue(key);
}

/**
 * Dotted path of a member chain: `ctx.params.id`, `ctx.params['id']` →
 * `ctx.params.id`, `this.logger` → `this.logger`. `undefined` when a segment
 * is dynamic or the root is not an identifier/`this`.
 */
export function memberPath(node: Node): string | undefined {
  const target = unwrap(node);
  if (target.type === 'Identifier') return target.name;
  if (target.type === 'ThisExpression') return 'this';
  if (target.type !== 'MemberExpression') return undefined;
  const object = memberPath(target.object);
  if (object === undefined) return undefined;
  if (!target.computed) return target.property.type === 'Identifier' ? `${object}.${target.property.name}` : undefined;
  const segment = stringValue(target.property);
  return segment === undefined ? undefined : `${object}.${segment}`;
}

/** Method name of `x.name(...)`, or `undefined` for other callees. */
export function calledMethod(call: CallExpression): string | undefined {
  const callee = unwrap(call.callee);
  if (callee.type !== 'MemberExpression') return undefined;
  if (!callee.computed) return callee.property.type === 'Identifier' ? callee.property.name : undefined;
  return stringValue(callee.property);
}

/** Receiver of `x.name(...)` (the `x`), or `undefined`. */
export function calleeObject(call: CallExpression): Expression | undefined {
  const callee = unwrap(call.callee);
  return callee.type === 'MemberExpression' ? callee.object : undefined;
}

/** `{ name: value }` (non-method, non-spread) property of an object literal. */
export function propertyOf(object: ObjectExpression, name: string): ObjectProperty | undefined {
  for (const property of object.properties) {
    if (property.type === 'Property' && !property.method && keyName(property.key) === name) {
      // `method: false` narrows a `Property` to the init form at runtime; the union keeps `ObjectMethodProperty`.
      return property as ObjectProperty;
    }
  }
  return undefined;
}

/** Whether an object literal has a key named `name` (any form: value, shorthand or method). */
export function hasKey(object: ObjectExpression, name: string): boolean {
  return object.properties.some((property) => property.type === 'Property' && keyName(property.key) === name);
}

/** Lower-case words of a name: `resetPasswordToken`, `RESET_PASSWORD_TOKEN` → `reset`, `password`, `token`. */
export function nameWords(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.toLowerCase());
}

export const isCall = (node: Node): node is CallExpression => node.type === 'CallExpression';

/** Converts UTF-16 offsets to 1-based line/column. */
export function createLocator(source: string): (offset: number) => { line: number; column: number } {
  const lineStarts = [0];
  for (let i = 0; i < source.length; i++) if (source.charCodeAt(i) === 10) lineStarts.push(i + 1);
  return (offset) => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if ((lineStarts[mid] ?? 0) <= offset) low = mid;
      else high = mid - 1;
    }
    return { line: low + 1, column: offset - (lineStarts[low] ?? 0) + 1 };
  };
}

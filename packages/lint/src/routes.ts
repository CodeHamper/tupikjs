import type { ArrowFunctionExpression, CallExpression, Expression, Function as FunctionNode, Node, ObjectExpression, Program } from 'oxc-parser';
import { calledMethod, calleeObject, findAll, hasKey, isCall, keyName, memberPath, propertyOf, stringValue, unwrap, walk } from './ast.js';

/** Route verbs of `ModuleBuilder` (`createModule().get('/path', { handler })`). */
const VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'all']);

export type HandlerFunction = ArrowFunctionExpression | FunctionNode;

/** A route declaration and what the rules need to know about it. */
export interface RouteInfo {
  readonly call: CallExpression;
  readonly path: string;
  readonly handler: HandlerFunction;
  /** `access: { owner }` on the route or a default `access({ owner })` on its module. */
  readonly ownerAccess: boolean;
  /** `schema.response` is declared (`true`), absent (`false`) or not statically known. */
  readonly responseSchema: boolean | 'unknown';
  /** `schema.body` is declared (`true`), absent (`false`) or not statically known. */
  readonly bodySchema: boolean | 'unknown';
  /** Whether `node` reads a route param (`ctx.params.id`, a destructured `id`, a local copy). */
  readsParam(node: Node): boolean;
}

/** `const name = <init>` bindings of the file, to follow shared options and module variables. */
type Bindings = ReadonlyMap<string, Expression>;

function collectBindings(program: Program): Bindings {
  const bindings = new Map<string, Expression>();
  walk(program, (node) => {
    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init) bindings.set(node.id.name, node.init);
  });
  return bindings;
}

/** Follows identifiers through `const` bindings (at most a few hops, no cycles). */
function resolve(node: Node, bindings: Bindings): Node {
  let current = unwrap(node);
  for (let hops = 0; hops < 5 && current.type === 'Identifier'; hops++) {
    const next = bindings.get(current.name);
    if (!next) break;
    current = unwrap(next);
  }
  return current;
}

function asObject(node: Node | null | undefined, bindings: Bindings): ObjectExpression | undefined {
  if (!node) return undefined;
  const resolved = resolve(node, bindings);
  return resolved.type === 'ObjectExpression' ? resolved : undefined;
}

/** `access` value grants an owner check (`{ owner: (ctx) => ... }`). */
function accessHasOwner(access: Node | null | undefined, bindings: Bindings): boolean {
  const object = asObject(access, bindings);
  return object !== undefined && hasKey(object, 'owner');
}

/** Walks the builder chain (`createModule(...).access(...).use(...)`) looking for a module-level owner rule. */
function moduleHasOwner(receiver: Node | undefined, bindings: Bindings): boolean {
  let current = receiver ? resolve(receiver, bindings) : undefined;
  while (current && isCall(current)) {
    const method = calledMethod(current);
    if (method === 'access' && accessHasOwner(current.arguments[0], bindings)) return true;
    const callee = unwrap(current.callee);
    if (callee.type === 'Identifier' && callee.name === 'createModule') {
      const options = asObject(current.arguments[1], bindings);
      return options !== undefined && accessHasOwner(propertyOf(options, 'access')?.value, bindings);
    }
    const next = calleeObject(current);
    current = next ? resolve(next, bindings) : undefined;
  }
  return false;
}

function handlerOf(options: ObjectExpression): HandlerFunction | undefined {
  for (const property of options.properties) {
    if (property.type !== 'Property' || keyName(property.key) !== 'handler') continue;
    const value = unwrap(property.value);
    if (value.type === 'ArrowFunctionExpression' || value.type === 'FunctionExpression') return value;
  }
  return undefined;
}

function schemaHas(options: ObjectExpression, bindings: Bindings, key: string): boolean | 'unknown' {
  const schema = propertyOf(options, 'schema');
  if (!schema) return hasKey(options, 'schema') ? 'unknown' : false;
  const object = asObject(schema.value, bindings);
  return object ? hasKey(object, key) : 'unknown';
}

/**
 * Param readers of a handler: `ctx.params.x` (any first-parameter name),
 * `params.x` when destructured (`({ params }) =>`), names destructured from
 * params (`({ params: { id } })`, `const { id } = ctx.params`) and locals
 * initialised from a param (`const id = Number(ctx.params.id)`).
 */
function paramReader(handler: HandlerFunction): (node: Node) => boolean {
  const roots = new Set<string>();
  const names = new Set<string>();
  const first = handler.params[0];
  if (first?.type === 'Identifier') roots.add(`${first.name}.params`);
  if (first?.type === 'ObjectPattern') {
    for (const property of first.properties) {
      if (property.type !== 'Property' || keyName(property.key) !== 'params') continue;
      if (property.value.type === 'Identifier') roots.add(property.value.name);
      if (property.value.type === 'ObjectPattern') addPatternNames(property.value, names);
    }
  }
  const isRoot = (node: Node): boolean => {
    const path = memberPath(node);
    return path !== undefined && roots.has(path);
  };
  const reads = (node: Node): boolean => {
    const target = unwrap(node);
    if (target.type === 'Identifier') return names.has(target.name) || roots.has(target.name);
    return target.type === 'MemberExpression' && (isRoot(target) || isRoot(target.object));
  };
  if (handler.body) {
    walk(handler.body, (node) => {
      if (node.type !== 'VariableDeclarator' || !node.init) return;
      if (node.id.type === 'ObjectPattern' && isRoot(node.init)) addPatternNames(node.id, names);
      if (node.id.type === 'Identifier' && containsParam(node.init, reads)) names.add(node.id.name);
    });
  }
  return reads;
}

function addPatternNames(pattern: Node, names: Set<string>): void {
  walk(pattern, (node) => {
    if (node.type === 'Property') {
      const value = unwrap(node.value);
      if (value.type === 'Identifier') names.add(value.name);
      if (value.type === 'AssignmentPattern' && value.left.type === 'Identifier') names.add(value.left.name);
    }
  });
}

/** Whether any node under `root` reads a param. */
export function containsParam(root: Node, reads: (node: Node) => boolean): boolean {
  let found = false;
  walk(
    root,
    (node) => {
      if (found) return false;
      if (reads(node)) found = true;
      return !found;
    },
    true,
  );
  return found;
}

/** Route declarations of a file: verb calls and `.route(METHOD, path, options)`. */
export function findRoutes(program: Program): RouteInfo[] {
  const bindings = collectBindings(program);
  const routes: RouteInfo[] = [];
  for (const call of findAll(program, isCall)) {
    const method = calledMethod(call);
    if (method === undefined) continue;
    const [first, second, third] = call.arguments;
    const isRoute = method === 'route' && stringValue(first) !== undefined;
    const pathNode = isRoute ? second : VERBS.has(method) ? first : undefined;
    const path = stringValue(pathNode);
    if (path === undefined || !path.startsWith('/')) continue;
    const options = asObject(isRoute ? third : second, bindings);
    const handler = options ? handlerOf(options) : undefined;
    if (!options || !handler) continue;
    routes.push({
      call,
      path,
      handler,
      ownerAccess: accessHasOwner(propertyOf(options, 'access')?.value, bindings) || moduleHasOwner(calleeObject(call), bindings),
      responseSchema: schemaHas(options, bindings, 'response'),
      bodySchema: schemaHas(options, bindings, 'body'),
      readsParam: paramReader(handler),
    });
  }
  return routes;
}

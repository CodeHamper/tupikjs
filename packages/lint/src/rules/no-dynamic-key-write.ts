import type { ArrowFunctionExpression, Function as FunctionNode, IfStatement, Node } from 'oxc-parser';
import { calledMethod, calleeObject, isCall, keyName, memberPath, stringValue, unwrap, walk } from '../ast.js';
import type { RuleDefinition } from '../types.js';

/** Request data the client controls: `ctx.body`, `req.query.x`, `c.params`, `ctx.req.body`, `request.cookies`... */
const REQUEST_DATA = /^(ctx|c|context|req|request|event)(\.req)?\.(body|query|params|headers|cookies)(\.|$)/;
/** Objects whose `.json()` is the request body: `await ctx.req.json()`, `request.json()`, `c.req.json()`. */
const REQUEST_OBJECT = /^(ctx|c|context|req|request|event)(\.req)?$/;
/** Keys of a handler's first parameter that hold request data (`({ body }) =>`, `({ body: b }) =>`). */
const REQUEST_KEYS = new Set(['body', 'query', 'params', 'headers', 'cookies']);
/** Array methods whose callback receives each element of the receiver (`Object.entries(x).forEach(([k, v]) => ...)`). */
const CALLBACK_METHODS = new Set(['forEach', 'map', 'filter', 'some', 'every', 'find', 'flatMap']);
/** Deep-merge helpers that copy keys one by one (lodash, deepmerge, defu...). */
const MERGE_CALLS = new Set(['merge', 'mergeWith', 'defaultsDeep', 'deepmerge', 'defu', 'extend']);
/** Keys that reach the prototype when written. */
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const FUNCTION_TYPES = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration']);
/** Statements that leave the current block or function. */
const EXIT_TYPES = new Set(['ReturnStatement', 'ThrowStatement', 'ContinueStatement', 'BreakStatement']);

const FIX =
  'A key from the request can be `__proto__`, `constructor` or `prototype`, which changes the prototype of the object (prototype pollution). ' +
  'Use a `Map`, an `Object.create(null)` record, an allow-list of keys, or reject those three names before writing; copy with `{ ...data }` instead of `Object.assign`.';

/** A declared name: whether it holds request data and whether it is an `Object.create(null)` record. */
interface Binding {
  tainted: boolean;
  nullProto: boolean;
}

/** Names bound by a declaration pattern (`a`, `{ a, b: c }`, `[a, ...rest]`, `a = 1`). */
function boundNames(pattern: Node, out: string[] = []): string[] {
  if (pattern.type === 'Identifier') out.push(pattern.name);
  else if (pattern.type === 'ObjectPattern') for (const p of pattern.properties) boundNames(p.type === 'RestElement' ? p.argument : p.value, out);
  else if (pattern.type === 'ArrayPattern') for (const e of pattern.elements) if (e) boundNames(e, out);
  else {
    // Default values and rest elements are not in the expression union of `Node`.
    const nested = pattern as unknown as { type: string; left?: Node; argument?: Node };
    if (nested.type === 'AssignmentPattern' && nested.left) boundNames(nested.left, out);
    else if (nested.type === 'RestElement' && nested.argument) boundNames(nested.argument, out);
  }
  return out;
}

function isFunction(node: Node): node is ArrowFunctionExpression | FunctionNode {
  return FUNCTION_TYPES.has(node.type);
}

/** Whether `node` is `Object.create(null)`: the only record the rule exempts. */
function isNullProtoRecord(node: Node): boolean {
  const target = unwrap(node);
  if (!isCall(target) || calledMethod(target) !== 'create' || memberPath(calleeObject(target) ?? target) !== 'Object') return false;
  const [argument] = target.arguments;
  const literal = argument && unwrap(argument);
  return literal?.type === 'Literal' && literal.value === null;
}

/** Whether a branch leaves the block it is in (a nested function's `return` does not). */
function exits(root: Node): boolean {
  let found = false;
  walk(root, (node) => {
    if (found || isFunction(node)) return false;
    if (EXIT_TYPES.has(node.type)) found = true;
    return undefined;
  });
  return found;
}

/** Operands of a chain of `operator`: `a && b && c` → `[a, b, c]`. */
function operands(node: Node, operator: '&&' | '||'): Node[] {
  const target = unwrap(node);
  if (target.type === 'LogicalExpression' && target.operator === operator) return [...operands(target.left, operator), ...operands(target.right, operator)];
  return [target];
}

/** `x.has(key)`, `x.includes(key)`, `Object.hasOwn(x, key)`, `Object.prototype.hasOwnProperty.call(x, key)`. */
function allowsKey(node: Node, key: string): boolean {
  const call = unwrap(node);
  if (!isCall(call)) return false;
  const [first, second] = call.arguments;
  const method = calledMethod(call);
  if ((method === 'has' || method === 'includes') && first && memberPath(first) === key) return true;
  if (method === 'hasOwn' && second && memberPath(second) === key) return true;
  return method === 'call' && second !== undefined && memberPath(second) === key && /hasOwnProperty$/.test(memberPath(calleeObject(call) ?? call) ?? '');
}

/** `key === '__proto__'` (or `==`, either side): a comparison that rejects a dangerous key. */
function rejectsKey(node: Node, key: string): boolean {
  const target = unwrap(node);
  if (target.type !== 'BinaryExpression' || (target.operator !== '===' && target.operator !== '==')) return false;
  const sides = [target.left, target.right];
  return sides.some((side) => memberPath(side) === key) && sides.some((side) => DANGEROUS_KEYS.has(stringValue(side) ?? ''));
}

/**
 * Whether the `if` test is false only when the key is allowed or safe, and the
 * branch leaves: `if (!ALLOWED.has(k)) return`, `if (k === '__proto__' || ...) continue`.
 */
function guardsKeyBefore(statement: IfStatement, key: string): boolean {
  if (!exits(statement.consequent)) return false;
  return operands(statement.test, '||').some((part) => {
    const negated = unwrap(part);
    if (negated.type === 'UnaryExpression' && negated.operator === '!') return allowsKey(negated.argument, key);
    return rejectsKey(part, key);
  });
}

/** Whether the write sits where the key is known to be allowed: the `if` branch, `?:` branch or `&&` right side. */
function guardsKeyAround(ancestors: readonly Node[], write: Node, key: string): boolean {
  const path = [...ancestors, write];
  return path.some((node, i) => {
    const next = path[i + 1];
    if (!next) return false;
    if (node.type === 'IfStatement' && node.consequent === next) return operands(node.test, '&&').some((part) => allowsKey(part, key));
    if (node.type === 'ConditionalExpression' && node.consequent === next) return allowsKey(node.test, key);
    return node.type === 'LogicalExpression' && node.operator === '&&' && node.right === next && allowsKey(node.left, key);
  });
}

export const noDynamicKeyWrite: RuleDefinition = {
  id: 'tupik/no-dynamic-key-write',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-1321',
  description: 'Writes to an object with a key taken from the request, or merges request data with Object.assign/merge (prototype pollution).',
  check({ program, report }) {
    /** Bindings per scope (function node, or the program), so a name in one function does not taint another. */
    const scopes = new Map<Node, Map<string, Binding>>();
    let changed = false;

    const declare = (scope: Node, name: string, tainted: boolean, nullProto = false): void => {
      let names = scopes.get(scope);
      if (!names) scopes.set(scope, (names = new Map()));
      let binding = names.get(name);
      if (!binding) names.set(name, (binding = { tainted: false, nullProto: false }));
      if (tainted && !binding.tainted) {
        binding.tainted = true;
        changed = true;
      }
      if (nullProto && !binding.nullProto) {
        binding.nullProto = true;
        changed = true;
      }
    };

    /** Scopes from the innermost function outwards, ending with the program. */
    const chainOf = (ancestors: readonly Node[]): Node[] => [...ancestors.filter(isFunction).reverse(), program];

    /** The binding a name refers to from `chain`: the innermost scope that declares it. */
    const lookup = (name: string, chain: readonly Node[]): Binding | undefined => {
      for (const scope of chain) {
        const binding = scopes.get(scope)?.get(name);
        if (binding) return binding;
      }
      return undefined;
    };

    /** Request data, a name copied from it, or `Object.keys/entries` of either, or `.json()` of the request. */
    const isTainted = (node: Node | null | undefined, chain: readonly Node[]): boolean => {
      if (!node) return false;
      const target = unwrap(node);
      if (isCall(target)) {
        const method = calledMethod(target) ?? '';
        const receiver = calleeObject(target);
        if (['keys', 'entries'].includes(method) && memberPath(receiver ?? target) === 'Object') return isTainted(target.arguments[0], chain);
        return method === 'json' && receiver !== undefined && REQUEST_OBJECT.test(memberPath(receiver) ?? '');
      }
      const path = memberPath(target);
      if (path === undefined) return target.type === 'MemberExpression' && isTainted(target.object, chain);
      return REQUEST_DATA.test(path) || (lookup(path.split('.')[0] ?? '', chain)?.tainted ?? false);
    };

    const isNullProtoObject = (node: Node, chain: readonly Node[]): boolean => {
      const path = memberPath(node);
      return path !== undefined && !path.includes('.') && (lookup(path, chain)?.nullProto ?? false);
    };

    // Bindings are collected until nothing changes: `const b = ctx.body; const k = b.key;` needs two passes when the order is reversed.
    const ifStatements: Array<{ statement: IfStatement; parent: Node }> = [];
    do {
      changed = false;
      walk(program, (node, ancestors) => {
        const chain = chainOf(ancestors);
        if (isFunction(node)) {
          const callback = ancestors[ancestors.length - 1];
          const fromTaintedList = callback !== undefined && isCall(callback) && callback.arguments[0] === node && CALLBACK_METHODS.has(calledMethod(callback) ?? '') && isTainted(calleeObject(callback), chain);
          node.params.forEach((param, index) => {
            if (index === 0 && param.type === 'ObjectPattern') {
              for (const property of param.properties) {
                const fromRequest = property.type === 'Property' && REQUEST_KEYS.has(keyName(property.key) ?? '');
                for (const name of boundNames(property.type === 'RestElement' ? property.argument : property.value)) declare(node, name, fromRequest);
              }
              return;
            }
            for (const name of boundNames(param)) declare(node, name, index === 0 && fromTaintedList);
          });
        } else if (node.type === 'VariableDeclarator') {
          const init = node.init ? unwrap(node.init) : undefined;
          const tainted = isTainted(node.init, chain);
          const nullProto = node.id.type === 'Identifier' && init !== undefined && isNullProtoRecord(init);
          for (const name of boundNames(node.id)) declare(chain[0] ?? program, name, tainted, nullProto);
        } else if ((node.type === 'ForInStatement' || node.type === 'ForOfStatement') && isTainted(node.right, chain)) {
          const names = node.left.type === 'VariableDeclaration' ? node.left.declarations.flatMap((d) => boundNames(d.id)) : boundNames(node.left);
          for (const name of names) declare(chain[0] ?? program, name, true);
        }
      });
    } while (changed);

    walk(program, (node, ancestors) => {
      if (node.type === 'IfStatement') ifStatements.push({ statement: node, parent: ancestors[ancestors.length - 1] ?? program });
      if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression' && node.left.computed) {
        const chain = chainOf(ancestors);
        const key = memberPath(node.left.property);
        if (key === undefined || !isTainted(node.left.property, chain) || isNullProtoObject(node.left.object, chain)) return;
        const guarded =
          guardsKeyAround(ancestors, node, key) ||
          ifStatements.some(({ statement, parent }) => parent.start <= node.start && node.end <= parent.end && statement.end <= node.start && guardsKeyBefore(statement, key));
        if (!guarded) report(node.left, `Writing with a key that comes from the request. ${FIX}`);
        return;
      }
      if (!isCall(node)) return;
      const chain = chainOf(ancestors);
      const callee = unwrap(node.callee);
      const name = callee.type === 'Identifier' ? callee.name : calledMethod(node);
      const receiver = calleeObject(node) ?? callee;
      if (name === 'set' && memberPath(receiver) === 'Reflect') {
        const [target, key] = node.arguments;
        if (key && isTainted(key, chain) && !(target && isNullProtoObject(target, chain))) report(key, `Writing with a key that comes from the request (\`Reflect.set\`). ${FIX}`);
        return;
      }
      const isAssign = name === 'assign' && memberPath(receiver) === 'Object';
      if (!isAssign && !MERGE_CALLS.has(name ?? '')) return;
      if (isAssign && node.arguments[0] && isNullProtoObject(node.arguments[0], chain)) return;
      const sources = node.arguments.slice(1);
      const leaked = sources.find((argument) => isTainted(argument.type === 'SpreadElement' ? argument.argument : argument, chain));
      if (leaked) report(leaked, `\`${isAssign ? 'Object.assign' : name}\` copies keys from the request one by one. ${FIX}`);
    });
  },
};

import type { ArrowFunctionExpression, CallExpression, Function as FunctionNode, Node, Program } from 'oxc-parser';
import { calledMethod, calleeObject, isCall, keyName, memberPath, stringValue, unwrap, walk } from './ast.js';
import type { RouteInfo } from './routes.js';

/** Usual names of the handler context or request object. */
const DEFAULT_ROOTS = ['ctx', 'c', 'context', 'req', 'request', 'event'];
/** Request fields the client controls. */
const REQUEST_KEYS = new Set(['body', 'query', 'params', 'headers', 'cookies', 'url']);
/** Methods of the request that read the body. */
const BODY_READERS = new Set(['json', 'text', 'formData', 'arrayBuffer', 'blob']);
/** Browser values an attacker sets through a link. */
const BROWSER_SOURCE = /^((window|document|globalThis|self)\.)?location(\.(search|hash|href|pathname))?$|^document\.(URL|documentURI|referrer)$|^window\.name$/;
/** Functions that return their argument in another form, still controlled by the caller. */
const PASS_THROUGH = new Set(['String', 'decodeURIComponent', 'decodeURI', 'unescape', 'atob', 'structuredClone']);
/** Methods that answer a question about the value instead of returning it. */
const PREDICATES = new Set(['includes', 'startsWith', 'endsWith', 'test', 'has', 'indexOf', 'lastIndexOf', 'localeCompare', 'search', 'every', 'some', 'findIndex', 'charCodeAt', 'codePointAt']);
/** Path helpers: joining a request value to a base keeps it under the caller's control. */
const JOINERS = new Set(['join', 'resolve', 'normalize', 'concat', 'format']);
/** Array callbacks whose first parameter is an element of the receiver. */
const CALLBACK_METHODS = new Set(['forEach', 'map', 'filter', 'some', 'every', 'find', 'flatMap']);
const FUNCTION_TYPES = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration']);
const EXIT_TYPES = new Set(['ReturnStatement', 'ThrowStatement', 'ContinueStatement', 'BreakStatement']);
/** Calls that throw on a bad value (`assertSafeUrl(url)`). */
const ASSERTION_NAME = /^(assert|validate|check|ensure|verify|require)/i;

export type AnyFunction = ArrowFunctionExpression | FunctionNode;

export function isFunction(node: Node): node is AnyFunction {
  return FUNCTION_TYPES.has(node.type);
}

/** Name of the function a call invokes: `name(...)` or `x.name(...)`. */
export function callName(call: CallExpression): string | undefined {
  const callee = unwrap(call.callee);
  return callee.type === 'Identifier' ? callee.name : calledMethod(call);
}

/** Names bound by a declaration pattern (`a`, `{ a, b: c }`, `[a, ...rest]`, `a = 1`). */
export function boundNames(pattern: Node, out: string[] = []): string[] {
  if (pattern.type === 'Identifier') out.push(pattern.name);
  else if (pattern.type === 'ObjectPattern') for (const p of pattern.properties) boundNames(p.type === 'RestElement' ? p.argument : p.value, out);
  else if (pattern.type === 'ArrayPattern') {
    for (const e of pattern.elements) if (e) boundNames(e, out);
  } else {
    // Default values, rest elements and parameter properties are not in the expression union of `Node`.
    const nested = pattern as unknown as { type: string; left?: Node; argument?: Node; parameter?: Node };
    if (nested.type === 'AssignmentPattern' && nested.left) boundNames(nested.left, out);
    else if (nested.type === 'RestElement' && nested.argument) boundNames(nested.argument, out);
    else if (nested.type === 'TSParameterProperty' && nested.parameter) boundNames(nested.parameter, out);
  }
  return out;
}

/** A value a binding is given: its initializer or the right side of an assignment, with the scope it is written in. */
interface Write {
  readonly value: Node;
  readonly ancestors: readonly Node[];
}

interface Binding {
  tainted: boolean;
  /** Initializer of a `const`/`let`/`var` that declares an identifier. */
  init?: Node;
  /** Every value the binding receives, in source order: the initializer, then each assignment (`=`, `+=`, ...). */
  writes: Write[];
  /** The value is not known from the code: parameter, destructuring, loop or catch variable. */
  opaque: boolean;
  /** Assigned after its declaration. */
  reassigned: boolean;
}

/** Longest chain of bindings followed when a string is built from other strings. */
const MAX_EXPANSION = 8;

export interface TaintOptions {
  /** Calls whose result is safe for the sink of the rule (`escapeHtml(x)`, `basename(x)`). */
  readonly sanitizer?: (name: string | undefined, call: CallExpression) => boolean;
}

/** Request-data flow of one file, as far as a per-file syntactic analysis can follow it. */
export interface Taint {
  /** Whether the value of `node` comes from the request (body, query, params, headers, cookies, URL). */
  isTainted(node: Node | null | undefined, ancestors: readonly Node[]): boolean;
  /**
   * Whether a check on the value runs before `node`: an `if` that calls something with it and leaves
   * (`if (!ALLOWED.has(host)) return`), an assertion call (`assertSafe(url)`), or an enclosing `if`/`?:`
   * whose test calls something with it. A presence check (`if (!url)`) does not count.
   */
  isGuarded(node: Node, ancestors: readonly Node[]): boolean;
  /** Tainted and not guarded. */
  flows(node: Node | null | undefined, ancestors: readonly Node[]): boolean;
  /**
   * Initializer of the `const`/`let` an identifier refers to, when the binding is never reassigned. A reassigned
   * binding has no single literal value, so `undefined` for it.
   */
  initOf(node: Node, ancestors: readonly Node[]): Node | undefined;
  /**
   * The string an expression builds, in order: static text and dynamic expressions. Identifiers bound to strings
   * are replaced by the strings they were given (every write, in order), so `const s = 'a'; s + x` gives text and `x`.
   * `undefined` when the node is not a string build and no string value reaches it. Each expression part carries the
   * scope it was written in.
   */
  textParts(node: Node, ancestors: readonly Node[]): StringPart[] | undefined;
  /** Whether the string value of `node` is fixed in the code: literal text only, or identifiers bound to such text. */
  isConstantText(node: Node, ancestors: readonly Node[]): boolean;
}

/** `.replace(/[^a-z0-9]/g, '')`: keeps an allow-list of characters, so the result is no longer free text. */
function isAllowListReplace(call: CallExpression, method: string | undefined): boolean {
  if (method !== 'replace' && method !== 'replaceAll') return false;
  const [pattern] = call.arguments;
  const literal = pattern ? unwrap(pattern) : undefined;
  return literal?.type === 'Literal' && 'regex' in literal && /^\[\^/.test(literal.regex.pattern);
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

/** Builds the request-data flow of a file. Each rule creates its own, with the sanitizers of its sink. */
export function createTaint(program: Program, routes: readonly RouteInfo[], options: TaintOptions = {}): Taint {
  const roots = new Set(DEFAULT_ROOTS);
  for (const route of routes) {
    const [first] = route.handler.params;
    if (first?.type === 'Identifier') roots.add(first.name);
  }
  const scopes = new Map<Node, Map<string, Binding>>();
  let changed = false;

  /** `ctx.body.x`, `c.req.query`, `request.url`: the path names request data. */
  const isRequestPath = (path: string): boolean => {
    if (BROWSER_SOURCE.test(path)) return true;
    const segments = path.split('.');
    if (!roots.has(segments[0] ?? '')) return false;
    let index = 1;
    while (segments[index] === 'req' || segments[index] === 'request' || segments[index] === 'raw') index++;
    return REQUEST_KEYS.has(segments[index] ?? '');
  };
  /** `ctx`, `ctx.req`, `request`: an object whose `.json()` reads the body. */
  const isRequestObject = (path: string): boolean => {
    const segments = path.split('.');
    return roots.has(segments[0] ?? '') && segments.slice(1).every((segment) => segment === 'req' || segment === 'request' || segment === 'raw');
  };

  const declare = (scope: Node, name: string, tainted: boolean, write?: Write, opaque = false): void => {
    let names = scopes.get(scope);
    if (!names) scopes.set(scope, (names = new Map()));
    let binding = names.get(name);
    if (!binding) names.set(name, (binding = { tainted: false, writes: [], opaque: false, reassigned: false }));
    if (write && !binding.writes.some((known) => known.value === write.value)) {
      if (binding.writes.length === 0) binding.init = write.value;
      binding.writes.push(write);
    }
    if (opaque) binding.opaque = true;
    if (tainted && !binding.tainted) {
      binding.tainted = true;
      changed = true;
    }
  };

  const chainOf = (ancestors: readonly Node[]): Node[] => [...ancestors.filter(isFunction).reverse(), program];

  const lookup = (name: string, chain: readonly Node[]): Binding | undefined => {
    for (const scope of chain) {
      const binding = scopes.get(scope)?.get(name);
      if (binding) return binding;
    }
    return undefined;
  };

  const some = (nodes: readonly Node[], chain: readonly Node[]): boolean => nodes.some((node) => tainted(node, chain));

  const callTainted = (call: CallExpression, chain: readonly Node[]): boolean => {
    const callee = unwrap(call.callee);
    const name = callName(call);
    if (options.sanitizer?.(name, call) || isAllowListReplace(call, name)) return false;
    if (callee.type === 'Identifier') return (PASS_THROUGH.has(callee.name) || JOINERS.has(callee.name)) && some(call.arguments, chain);
    const receiver = calleeObject(call);
    if (name === undefined || !receiver) return false;
    const receiverPath = memberPath(receiver);
    if (receiverPath !== undefined) {
      if (BODY_READERS.has(name) && isRequestObject(receiverPath)) return true;
      if (name === 'cookie' && roots.has(receiverPath)) return true;
      if (receiverPath === 'Object' || receiverPath === 'JSON' || receiverPath === 'Buffer' || receiverPath === 'Array') return some(call.arguments.slice(0, 1), chain);
      if (receiverPath === 'Math' || receiverPath === 'Number') return false;
    }
    if (PREDICATES.has(name)) return false;
    if (tainted(receiver, chain)) return true;
    return JOINERS.has(name) && some(call.arguments, chain);
  };

  const tainted = (node: Node | null | undefined, chain: readonly Node[]): boolean => {
    if (!node) return false;
    const target = unwrap(node);
    switch (target.type) {
      case 'TemplateLiteral':
        return some(target.expressions, chain);
      case 'BinaryExpression':
        return target.operator === '+' && (tainted(target.left, chain) || tainted(target.right, chain));
      case 'LogicalExpression':
        return tainted(target.left, chain) || tainted(target.right, chain);
      case 'ConditionalExpression':
        return tainted(target.consequent, chain) || tainted(target.alternate, chain);
      case 'ArrayExpression':
        return target.elements.some((element) => element !== null && tainted(element, chain));
      case 'ObjectExpression':
        return target.properties.some((property) => tainted(property.type === 'SpreadElement' ? property.argument : property.value, chain));
      case 'SpreadElement':
        return tainted(target.argument, chain);
      case 'NewExpression': {
        const callee = unwrap(target.callee);
        return callee.type === 'Identifier' && ['URL', 'URLSearchParams', 'String', 'Request'].includes(callee.name) && some(target.arguments.slice(0, 1), chain);
      }
      case 'CallExpression':
        return callTainted(target, chain);
      case 'Identifier':
        return lookup(target.name, chain)?.tainted ?? false;
      case 'MemberExpression': {
        if (!target.computed && target.property.type === 'Identifier' && target.property.name === 'length') return false;
        const path = memberPath(target);
        if (path === undefined) return tainted(target.object, chain);
        return isRequestPath(path) || (lookup(path.split('.')[0] ?? '', chain)?.tainted ?? false);
      }
      default:
        return false;
    }
  };

  // Bindings are collected until nothing changes, so the order of declarations does not matter.
  do {
    changed = false;
    walk(program, (node, ancestors) => {
      const chain = chainOf(ancestors);
      if (isFunction(node)) {
        const parent = ancestors[ancestors.length - 1];
        const fromTaintedList = parent !== undefined && isCall(parent) && parent.arguments[0] === node && CALLBACK_METHODS.has(calledMethod(parent) ?? '') && tainted(calleeObject(parent), chain);
        node.params.forEach((param, index) => {
          if (index === 0 && param.type === 'ObjectPattern') {
            for (const property of param.properties) {
              const fromRequest = property.type === 'Property' && REQUEST_KEYS.has(keyName(property.key) ?? '');
              for (const name of boundNames(property.type === 'RestElement' ? property.argument : property.value)) declare(node, name, fromRequest, undefined, true);
            }
            return;
          }
          for (const name of boundNames(param)) declare(node, name, index === 0 && fromTaintedList, undefined, true);
        });
      } else if (node.type === 'VariableDeclarator') {
        const isTainted = tainted(node.init, chain);
        const scope = chain[0] ?? program;
        if (node.id.type === 'Identifier') declare(scope, node.id.name, isTainted, node.init ? { value: node.init, ancestors: [...ancestors] } : undefined);
        else for (const name of boundNames(node.id)) declare(scope, name, isTainted, undefined, true);
      } else if (node.type === 'AssignmentExpression' && node.left.type === 'Identifier') {
        const binding = lookup(node.left.name, chain);
        if (binding) {
          binding.reassigned = true;
          if (!binding.writes.some((known) => known.value === node.right)) binding.writes.push({ value: node.right, ancestors: [...ancestors] });
          if (!binding.tainted && tainted(node.right, chain)) {
            binding.tainted = true;
            changed = true;
          }
        }
      } else if ((node.type === 'ForInStatement' || node.type === 'ForOfStatement') && tainted(node.right, chain)) {
        const names = node.left.type === 'VariableDeclaration' ? node.left.declarations.flatMap((d) => boundNames(d.id)) : boundNames(node.left);
        for (const name of names) declare(chain[0] ?? program, name, true, undefined, true);
      } else if (node.type === 'CatchClause' && node.param) {
        for (const name of boundNames(node.param)) declare(chain[0] ?? program, name, false, undefined, true);
      }
    });
  } while (changed);

  /** Identifiers and request paths read under `node`. */
  const subjectsOf = (node: Node, out = new Set<string>()): Set<string> => {
    walk(
      node,
      (child) => {
        if (child.type === 'Identifier') out.add(child.name);
        else if (child.type === 'MemberExpression') {
          const path = memberPath(child);
          if (path !== undefined && isRequestPath(path)) {
            out.add(path);
            return false;
          }
        }
        return undefined;
      },
      true,
    );
    return out;
  };

  /** Guards (exiting `if`s and assertion calls) per function, found once. */
  interface Guard {
    readonly scope: Node;
    readonly end: number;
    readonly test: Node;
    readonly assertion: boolean;
  }
  const guards: Guard[] = [];
  const derived: Array<{ scope: Node; name: string; init: Node }> = [];
  walk(program, (node, ancestors) => {
    const scope = chainOf(ancestors)[0] ?? program;
    if (node.type === 'IfStatement' && exits(node.consequent)) guards.push({ scope, end: node.end, test: node.test, assertion: false });
    if (node.type === 'ExpressionStatement') {
      const call = unwrap(node.expression);
      if (isCall(call) && ASSERTION_NAME.test(callName(call) ?? '')) guards.push({ scope, end: node.end, test: call, assertion: true });
    }
    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init) derived.push({ scope, name: node.id.name, init: node.init });
  });

  /** Whether `test` calls something with one of `subjects` (as receiver or argument). */
  const checks = (test: Node, subjects: ReadonlySet<string>): boolean => {
    let found = false;
    walk(test, (node) => {
      if (found) return false;
      if (isCall(node)) {
        for (const subject of subjectsOf(node)) if (subjects.has(subject)) found = true;
      }
      return !found;
    });
    return found;
  };

  const isGuarded = (node: Node, ancestors: readonly Node[]): boolean => {
    const chain = chainOf(ancestors);
    const scope = chain[0] ?? program;
    const subjects = subjectsOf(node);
    // One hop back (`const target = new URL(next)` checks `next`) and forward (`const host = target.hostname`).
    for (const name of [...subjects]) {
      const init = lookup(name, chain)?.init;
      if (init) subjectsOf(init, subjects);
    }
    for (const entry of derived) {
      if (entry.scope !== scope || subjects.has(entry.name)) continue;
      for (const subject of subjectsOf(entry.init)) {
        if (subjects.has(subject) && lookup(subject, chain)?.tainted) {
          subjects.add(entry.name);
          break;
        }
      }
    }
    // Names that never hold request data say nothing about the value (`ctx`, `fetch`, `db`).
    const relevant = new Set([...subjects].filter((subject) => subject.includes('.') || lookup(subject, chain) !== undefined));
    if (guards.some((guard) => guard.scope === scope && guard.end <= node.start && checks(guard.test, relevant))) return true;
    // `isLocal(next) ? next : '/'`: the value itself is the checked branch.
    const self = unwrap(node);
    if (self.type === 'ConditionalExpression' && checks(self.test, relevant)) return true;
    const path = [...ancestors, node];
    return path.some((ancestor, i) => {
      const next = path[i + 1];
      if (!next) return false;
      if (ancestor.type === 'IfStatement' || ancestor.type === 'ConditionalExpression') return ancestor.test !== next && checks(ancestor.test, relevant);
      return ancestor.type === 'LogicalExpression' && ancestor.operator === '&&' && ancestor.right === next && checks(ancestor.left, relevant);
    });
  };

  /** Parts of the string bound to an identifier, or `undefined` when the identifier has no known writes. */
  const expandIdentifier = (node: Node, ancestors: readonly Node[], depth: number, seen: ReadonlySet<Binding>, site: Node): Expansion | undefined => {
    const target = unwrap(node);
    if (target.type !== 'Identifier' || depth > MAX_EXPANSION) return undefined;
    const binding = lookup(target.name, chainOf(ancestors));
    if (!binding || binding.opaque || binding.writes.length === 0 || seen.has(binding)) return undefined;
    const path = new Set([...seen, binding]);
    const expansion: Expansion = { parts: [], build: false };
    for (const write of binding.writes) {
      const part = textPartsOf(write.value, write.ancestors, depth + 1, path, site);
      expansion.parts.push(...part.parts);
      expansion.build ||= part.build;
    }
    return expansion;
  };

  /** Parts of one written value; `build` tells whether it is a string build (or holds one), not a plain value. */
  const textPartsOf = (node: Node, ancestors: readonly Node[], depth: number, seen: ReadonlySet<Binding>, site: Node): Expansion => {
    let build = false;
    const leaf = (sub: Node): StringPart[] => {
      const inner = expandIdentifier(sub, ancestors, depth, seen, site);
      if (inner) {
        build ||= inner.build;
        return inner.parts;
      }
      return [{ expression: sub, ancestors, via: site }];
    };
    const direct = stringParts(node, false, leaf);
    if (direct) return { parts: direct, build: true };
    return { parts: leaf(node), build };
  };

  const textParts = (node: Node, ancestors: readonly Node[]): StringPart[] | undefined => {
    const leaf = (sub: Node): StringPart[] => expandIdentifier(sub, ancestors, 0, new Set(), sub)?.parts ?? [{ expression: sub, ancestors }];
    const built = stringParts(node, false, leaf);
    if (built) return built;
    const bound = expandIdentifier(node, ancestors, 0, new Set(), node);
    return bound?.build ? bound.parts : undefined;
  };

  const isConstantText = (node: Node, ancestors: readonly Node[]): boolean => {
    const parts = textParts(node, ancestors);
    return parts !== undefined && parts.every((part) => 'text' in part || unwrap(part.expression).type === 'Literal');
  };

  return {
    isTainted: (node, ancestors) => tainted(node, chainOf(ancestors)),
    isGuarded,
    flows: (node, ancestors) => node !== null && node !== undefined && tainted(node, chainOf(ancestors)) && !isGuarded(node, ancestors),
    initOf: (node, ancestors) => {
      const target = unwrap(node);
      if (target.type !== 'Identifier') return undefined;
      const binding = lookup(target.name, chainOf(ancestors));
      return binding && !binding.reassigned ? binding.init : undefined;
    },
    textParts,
    isConstantText,
  };
}

/** Pieces of a string built with a template or `+`: static text and dynamic expressions, in order. */
export type StringPart =
  | { readonly text: string }
  | {
      readonly expression: Node;
      /** Scope the expression was written in, when it was reached through a binding. */
      readonly ancestors?: readonly Node[];
      /** The identifier at the use site this value came from (`sort` for `const sort = ctx.query.sort`). */
      readonly via?: Node;
    };

/** Parts of a value and whether they come from a string build (`build`) rather than a plain value. */
interface Expansion {
  parts: StringPart[];
  build: boolean;
}

/**
 * Flattens `` `a${b}c` `` and `'a' + b + 'c'`; `undefined` when `node` is not a string build. `leaf` resolves the
 * operands that are not text themselves (identifiers bound to strings); by default each one is an expression part.
 */
export function stringParts(node: Node, anyAddition = false, leaf?: (operand: Node) => StringPart[]): StringPart[] | undefined {
  const target = unwrap(node);
  const text = stringValue(target);
  if (text !== undefined) return [{ text }];
  const operand = (sub: Node): StringPart[] => stringParts(sub, anyAddition, leaf) ?? leaf?.(sub) ?? [{ expression: sub }];
  if (target.type === 'TemplateLiteral') {
    const parts: StringPart[] = [];
    target.quasis.forEach((quasi, index) => {
      const value = quasi.value.cooked ?? quasi.value.raw;
      if (value !== '') parts.push({ text: value });
      const expression = target.expressions[index];
      if (expression) parts.push(...operand(expression));
    });
    return parts;
  }
  if (target.type === 'BinaryExpression' && target.operator === '+') {
    const left = operand(target.left);
    const right = operand(target.right);
    // `a + b` of two non-strings is arithmetic, not a string build.
    if (!anyAddition && left.every((part) => 'expression' in part) && right.every((part) => 'expression' in part) && !isStringy(target.left) && !isStringy(target.right)) return undefined;
    return [...left, ...right];
  }
  return undefined;
}

function isStringy(node: Node): boolean {
  const target = unwrap(node);
  return target.type === 'TemplateLiteral' || (target.type === 'BinaryExpression' && target.operator === '+' && (isStringy(target.left) || isStringy(target.right))) || stringValue(target) !== undefined;
}

/** `pathname.replace(/^\/+/, '/')`: a path whose leading slashes were reduced to one cannot name another host. */
function collapsesLeadingSlashes(node: Node): boolean {
  const target = unwrap(node);
  if (!isCall(target) || calledMethod(target) !== 'replace') return false;
  const [pattern, replacement] = target.arguments;
  const literal = pattern ? unwrap(pattern) : undefined;
  return literal?.type === 'Literal' && 'regex' in literal && /^\^(\\\/|\[[^\]]*\\?\/[^\]]*\])\+/.test(literal.regex.pattern) && stringValue(replacement) === '/';
}

/**
 * Whether request data decides where a URL points: the whole value, or the
 * part before the host ends. `https://api.example/users/${id}` and `/docs/${slug}`
 * keep their origin; `${base}`, `https://${host}/x` and `'/' + next` (`//evil.example`) do not.
 */
export function controlsOrigin(node: Node, ancestors: readonly Node[], taint: Taint): boolean {
  const target = unwrap(node);
  if (target.type === 'NewExpression' && target.arguments[0]) {
    const callee = unwrap(target.callee);
    if (callee.type === 'Identifier' && (callee.name === 'URL' || callee.name === 'Request')) return controlsOrigin(target.arguments[0], ancestors, taint);
  }
  if (!taint.isTainted(target, ancestors)) return false;
  const init = taint.initOf(target, ancestors);
  if (init && stringParts(init) !== undefined && unwrap(init).type !== 'Identifier') return controlsOrigin(init, ancestors, taint);
  // A URL is text, so `a + b` here is always a concatenation.
  const parts = stringParts(target, true);
  if (!parts) return !collapsesLeadingSlashes(target);
  let prefix = '';
  for (const part of parts) {
    if ('text' in part) {
      prefix += part.text;
      continue;
    }
    if (!taint.isTainted(part.expression, ancestors)) {
      // A base the code chose (`${API_URL}/...`) fixes the origin when it comes first.
      if (prefix === '') return false;
      prefix += '\u0000';
      continue;
    }
    if (prefix === '' && collapsesLeadingSlashes(part.expression)) return false;
    return !(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]+[/?#]/i.test(prefix) || /^\.{0,2}\/[^/\\]/.test(prefix) || /^[?#]/.test(prefix));
  }
  return false;
}

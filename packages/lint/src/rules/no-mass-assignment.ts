import type { Node } from 'oxc-parser';
import { calledMethod, calleeObject, isCall, keyName, memberPath, propertyOf, unwrap, walk } from '../ast.js';
import type { HandlerFunction } from '../routes.js';
import type { RuleDefinition } from '../types.js';

/** Writes that take a record: query builders, ORMs and document stores. */
const WRITERS = new Set(['values', 'set', 'create', 'createMany', 'update', 'updateMany', 'upsert', 'insert', 'insertOne', 'insertMany', 'updateOne', 'findOneAndUpdate', 'findByIdAndUpdate', 'save', 'patch', 'put', 'add']);
/** Option keys that hold the record (`{ data: body }`, `{ $set: body }`). */
const RECORD_KEYS = new Set(['data', 'create', 'update', '$set', 'values', 'set']);
/** Receivers that are not a store, although the method name matches (`ctx.set`, `headers.set`, `map.set`, `cache.put`). */
const NOT_A_STORE = /(^|\.)(ctx|c|context|headers|resHeaders|res|response|rawStore|map|cache|kv|storage|localStorage|sessionStorage|params|searchParams|form|formData|state|store|session)$/i;
const BODY_READERS = new Set(['json', 'formData']);

/** Names that hold the whole request body inside a handler. */
function bodyNames(handler: HandlerFunction): { isBody(node: Node): boolean } {
  const paths = new Set<string>();
  const requests = new Set<string>();
  const [first] = handler.params;
  if (first?.type === 'Identifier') {
    paths.add(`${first.name}.body`);
    requests.add(`${first.name}.req`);
  } else if (first?.type === 'ObjectPattern') {
    for (const property of first.properties) {
      if (property.type !== 'Property' || property.value.type !== 'Identifier') continue;
      if (keyName(property.key) === 'body') paths.add(property.value.name);
      if (keyName(property.key) === 'req') requests.add(property.value.name);
    }
  }
  const isBody = (node: Node): boolean => {
    const target = unwrap(node);
    if (isCall(target)) {
      const receiver = calleeObject(target);
      return BODY_READERS.has(calledMethod(target) ?? '') && receiver !== undefined && requests.has(memberPath(receiver) ?? '');
    }
    return paths.has(memberPath(target) ?? '');
  };
  if (handler.body) {
    walk(handler.body, (node) => {
      if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init && isBody(node.init)) paths.add(node.id.name);
    });
  }
  return { isBody };
}

export const noMassAssignment: RuleDefinition = {
  id: 'tupik/no-mass-assignment',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-915',
  description: 'Whole request body written to the database in a route without schema.body (the client sets any column).',
  check({ routes, report }) {
    const seen = new Set<HandlerFunction>();
    for (const route of routes) {
      // A body schema validates and strips the input, so the handler sees only declared fields.
      if (route.bodySchema !== false || seen.has(route.handler) || !route.handler.body) continue;
      seen.add(route.handler);
      const { isBody } = bodyNames(route.handler);
      /** The body itself, `{ ...body }`, or `{ data: body }`. */
      const carriesBody = (node: Node, depth = 0): Node | undefined => {
        const target = unwrap(node);
        if (isBody(target)) return target;
        if (target.type !== 'ObjectExpression' || depth > 1) return undefined;
        for (const property of target.properties) {
          if (property.type === 'SpreadElement') {
            if (isBody(property.argument)) return property;
          } else if (RECORD_KEYS.has(keyName(property.key) ?? '')) {
            const inner = carriesBody(property.value, depth + 1);
            if (inner) return inner;
          }
        }
        return undefined;
      };
      walk(route.handler.body, (node) => {
        if (!isCall(node) || !WRITERS.has(calledMethod(node) ?? '')) return;
        const receiver = calleeObject(node);
        if (receiver && NOT_A_STORE.test(memberPath(receiver) ?? '')) return;
        for (const argument of node.arguments) {
          const found = argument.type === 'SpreadElement' ? undefined : carriesBody(argument);
          if (!found) continue;
          report(
            found,
            'The whole request body is written to the database and the route declares no `schema.body`: the client can set any column (`role`, `ownerId`, `verified`, `balance`). ' +
              'Declare `schema.body` with the fields the route accepts, or copy them one by one (`{ title: body.title }`).',
          );
          break;
        }
      });
    }
  },
};

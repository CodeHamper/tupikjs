import type { CallExpression, Node } from 'oxc-parser';
import { calledMethod, calleeObject, hasKey, isCall, memberPath, stringValue, unwrap, walk } from '../ast.js';
import type { RouteInfo } from '../routes.js';
import type { RuleDefinition } from '../types.js';

/** Prisma/Drizzle relational/TypeORM calls taking an options object: raw unless it picks fields. */
const FINDERS = new Set(['findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow', 'findMany', 'findOne', 'create', 'update', 'upsert', 'delete']);
/** Finders by key (Mongoose/Sequelize/TypeORM): always the whole record. */
const KEY_FINDERS = new Set(['findById', 'findByPk', 'findOneBy', 'findBy']);
const FIELD_PICKERS = ['select', 'columns', 'omit', 'attributes'] as const;
const STAR_SQL = /\bselect\s+(?:\w+\.)?\*|\breturning\s+\*/i;
/** Context methods that send a string as is. */
const TEXT_RESPONDERS = new Set(['text', 'html']);

type QueryShape = 'raw' | 'picked';

/** Classifies a call chain as a raw row query, a query that picks fields, or not a query. */
function classifyQuery(node: Node): QueryShape | undefined {
  let current: Node | undefined = unwrap(node);
  let shape: QueryShape | undefined;
  while (current && isCall(current)) {
    shape ??= classifyCall(current);
    const receiver = calleeObject(current);
    current = receiver ? unwrap(receiver) : undefined;
  }
  return shape;
}

function classifyCall(call: CallExpression): QueryShape | undefined {
  const method = calledMethod(call);
  const [first] = call.arguments;
  if (method === 'prepare' || method === 'query' || method === 'execute' || method === 'raw') {
    const sql = stringValue(first);
    if (sql === undefined || !/^\s*(select|insert|update|delete|with)\b/i.test(sql)) return undefined;
    return STAR_SQL.test(sql) ? 'raw' : 'picked';
  }
  if (method === 'select' || method === 'returning') return call.arguments.length === 0 ? 'raw' : 'picked';
  if (method === undefined) return undefined;
  if (KEY_FINDERS.has(method)) return 'raw';
  if (!FINDERS.has(method)) return undefined;
  // Drizzle `db.update(table)` / `db.delete(table)` take a table, not options: not a finder.
  const options = first ? unwrap(first) : undefined;
  if (options && options.type !== 'ObjectExpression') return undefined;
  return options && FIELD_PICKERS.some((key) => hasKey(options, key)) ? 'picked' : 'raw';
}

function isSqlTemplate(node: Node): boolean {
  const target = unwrap(node);
  if (target.type !== 'TaggedTemplateExpression') return false;
  const tag = memberPath(target.tag) ?? '';
  return /(^|\.)sql$/i.test(tag) && STAR_SQL.test(target.quasi.quasis.map((q) => q.value.raw).join('?'));
}

const isRaw = (node: Node): boolean => isSqlTemplate(node) || classifyQuery(node) === 'raw';

const MESSAGE =
  'Handler returns a database row as is: every column (password hash, tokens, internal flags, other tenants\' ids) goes to the client, including columns added later. ' +
  'Map it to a response object (`({ id: row.id, name: row.name })`), select the columns in the query, or declare `schema.response` so Tupik strips unknown fields.';

/** Used where the response shaper does not run, so a response schema would not help. */
const BYPASS_MESSAGE =
  'Handler sends a database row in a hand-built response: every column goes to the client, and `schema.response` does not apply here ' +
  '(only returned values and `ctx.json` are cut, `secret` fields included). ' +
  'Return the object or use `ctx.json(...)` with a response schema, or build the object field by field (`({ id: row.id, name: row.name })`).';

/** Locals of the handler that hold a raw query result (`const row = await db...first()`). */
function rawLocals(route: RouteInfo): Set<string> {
  const names = new Set<string>();
  if (!route.handler.body) return names;
  walk(route.handler.body, (node) => {
    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init && isRaw(node.init)) names.add(node.id.name);
  });
  return names;
}

/** `row`, `rows.results` (D1 `.all()`) or the raw query itself. */
function isRawValue(node: Node, locals: Set<string>): boolean {
  const target = unwrap(node);
  if (target.type === 'Identifier') return locals.has(target.name);
  if (target.type === 'MemberExpression' && !target.computed && target.property.name === 'results') return isRawValue(target.object, locals);
  return isRaw(target);
}

/** `x` of `JSON.stringify(x)`. */
function stringified(node: Node | undefined): Node | undefined {
  const target = node ? unwrap(node) : undefined;
  return target?.type === 'CallExpression' && memberPath(target.callee) === 'JSON.stringify' ? target.arguments[0] : undefined;
}

/** What a response that skips the shaper sends: `Response.json(x)`, or `JSON.stringify(x)` in `new Response`, `ctx.text` and `ctx.html`. */
function handBuiltValue(node: Node): Node | undefined {
  if (node.type === 'NewExpression') return memberPath(node.callee) === 'Response' ? stringified(node.arguments[0]) : undefined;
  if (node.type !== 'CallExpression') return undefined;
  if (memberPath(node.callee) === 'Response.json') return node.arguments[0];
  return TEXT_RESPONDERS.has(calledMethod(node) ?? '') ? stringified(node.arguments[0]) : undefined;
}

export const noRawRowResponse: RuleDefinition = {
  id: 'tupik/no-raw-row-response',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-213',
  description: 'Handler returns a database row/result as is instead of mapping or selecting the fields to expose.',
  check({ routes, report }) {
    for (const route of routes) {
      const { body } = route.handler;
      if (!body) continue;
      // A declared response schema runs through the response shaper, which strips unknown fields.
      const shaped = route.responseSchema !== false;
      const locals = rawLocals(route);
      if (!shaped && body.type !== 'BlockStatement' && isRawValue(body, locals)) report(body, MESSAGE);
      walk(body, (node) => {
        // Nested functions (callbacks, `.map`) return their own values.
        if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression' || node.type === 'FunctionDeclaration') return false;
        const sent = handBuiltValue(node);
        if (sent) {
          if (isRawValue(sent, locals)) report(sent, BYPASS_MESSAGE);
          return undefined;
        }
        if (shaped) return undefined;
        if (node.type === 'ReturnStatement' && node.argument && isRawValue(node.argument, locals)) report(node.argument, MESSAGE);
        if (node.type === 'CallExpression' && calledMethod(node) === 'json') {
          const [value] = node.arguments;
          if (value && value.type !== 'SpreadElement' && isRawValue(value, locals)) report(value, MESSAGE);
        }
        return undefined;
      });
    }
  },
};

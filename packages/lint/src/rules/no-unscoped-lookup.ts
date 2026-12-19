import type { Node } from 'oxc-parser';
import { calledMethod, calleeObject, memberPath, walk } from '../ast.js';
import { containsParam, type RouteInfo } from '../routes.js';
import type { RuleDefinition } from '../types.js';

/**
 * Calls that look a record up by key: Drizzle `.where`, D1/SQLite `.bind`,
 * Prisma/TypeORM/Sequelize finders and mutations, `pg`/`mysql` `.query`.
 */
const LOOKUP_METHODS = new Set([
  'where',
  'bind',
  'query',
  'execute',
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'findOne',
  'findOneBy',
  'findBy',
  'findById',
  'findByPk',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);

/** Text that scopes a lookup to the caller: owner/tenant columns or the principal. */
const SCOPE_PATTERN =
  /owner|tenant|principal|user_?id|account_?id|workspace_?id|org(?:anization)?_?id|created_?by|author_?id|session\.user/i;

/** The caller, on one side of a manual ownership check. */
const PRINCIPAL_PATTERN = /principal|session\.user/i;

/** The record's owner or tenant column, on the other side of a manual ownership check. */
const OWNER_PATTERN = /owner|tenant/i;

const MESSAGE =
  'Lookup by a route param without an owner/tenant filter (BOLA): any signed-in user can read or change another user\'s record by changing the id. ' +
  'Add the principal to the same filter (e.g. `and(eq(t.id, ctx.params.id), eq(t.ownerId, ctx.principal.id))`, `WHERE id = ? AND owner_id = ?`), ' +
  'or declare `access: { owner: (ctx) => ... }` on the route.';

/** Source of `node` with every param read blanked, so a param named `userId` does not count as scoping. */
function scopeText(source: string, node: Node, route: RouteInfo): string {
  let text = source.slice(node.start, node.end);
  walk(
    node,
    (child) => {
      if (!route.readsParam(child)) return;
      const from = child.start - node.start;
      const to = child.end - node.start;
      text = text.slice(0, from) + ' '.repeat(to - from) + text.slice(to);
      return false;
    },
    true,
  );
  return text;
}

/** A side that reads the record's owner, not the caller's own fields (`principal.ownerId` is not one). */
function isOwnerSide(path: string): boolean {
  return OWNER_PATTERN.test(path) && !PRINCIPAL_PATTERN.test(path);
}

/** Functions whose `return` does not leave the handler. */
const NESTED_FUNCTIONS = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration']);

/** Wrappers that keep a comparison a guard: `!(a === b)`, `a === b || c`, `(a === b)`. */
const TEST_WRAPPERS = new Set(['LogicalExpression', 'UnaryExpression', 'ParenthesizedExpression']);

/** A statement that leaves the handler: the branch returns or throws (nested functions do not count). */
function leavesHandler(root: Node): boolean {
  let found = false;
  walk(root, (node) => {
    if (found || NESTED_FUNCTIONS.has(node.type)) return false;
    if (node.type === 'ReturnStatement' || node.type === 'ThrowStatement') found = true;
    return undefined;
  });
  return found;
}

/** Whether `comparison` is the test of an `if` whose branch leaves the handler (directly or through `||`, `&&`, `!`). */
function guardsExit(ancestors: readonly Node[], comparison: Node): boolean {
  // Under a nested function the `return` belongs to that function, not to the handler.
  if (ancestors.some((node) => NESTED_FUNCTIONS.has(node.type))) return false;
  let child = comparison;
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const parent = ancestors[i];
    if (parent?.type === 'IfStatement') return parent.test === child && leavesHandler(parent.consequent);
    if (!parent || !TEST_WRAPPERS.has(parent.type)) return false;
    child = parent;
  }
  return false;
}

/**
 * A comparison that checks the record's owner against the caller and guards an exit:
 * `if (row.ownerId !== ctx.principal.id) return ...`. Comparisons whose result is
 * discarded, literals and comparisons that do not leave the handler do not count.
 */
function hasManualCheck(route: RouteInfo): boolean {
  let found = false;
  if (!route.handler.body) return false;
  walk(route.handler.body, (node, ancestors) => {
    if (found) return false;
    if (node.type !== 'BinaryExpression' || !['===', '!==', '==', '!='].includes(node.operator)) return undefined;
    const left = memberPath(node.left);
    const right = memberPath(node.right);
    if (left === undefined || right === undefined) return undefined;
    const compared = (isOwnerSide(left) && PRINCIPAL_PATTERN.test(right)) || (isOwnerSide(right) && PRINCIPAL_PATTERN.test(left));
    if (compared && guardsExit(ancestors, node)) found = true;
    return undefined;
  });
  return found;
}

export const noUnscopedLookup: RuleDefinition = {
  id: 'tupik/no-unscoped-lookup',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-639',
  description: 'Database lookup by a route param without an owner/tenant filter or an `access.owner` rule (BOLA).',
  check({ routes, source, report }) {
    for (const route of routes) {
      if (route.ownerAccess || !route.handler.body || hasManualCheck(route)) continue;
      walk(route.handler.body, (node) => {
        if (node.type === 'TaggedTemplateExpression') {
          const tag = memberPath(node.tag) ?? '';
          if (/(^|\.)sql$/i.test(tag) && containsParam(node.quasi, route.readsParam) && !SCOPE_PATTERN.test(scopeText(source, node.quasi, route))) {
            report(node, MESSAGE);
          }
          return undefined;
        }
        if (node.type !== 'CallExpression') return undefined;
        const method = calledMethod(node);
        if (method === undefined || !LOOKUP_METHODS.has(method)) return undefined;
        if (!node.arguments.some((argument) => containsParam(argument, route.readsParam))) return undefined;
        // `.bind(id)` carries its filter in the SQL of `prepare(...)`: the whole chain is the scope.
        const receiver = method === 'bind' ? calleeObject(node) : undefined;
        const scope = node.arguments.map((argument) => scopeText(source, argument, route)).join(' ') + (receiver ? scopeText(source, receiver, route) : '');
        if (SCOPE_PATTERN.test(scope)) return undefined;
        report(node, MESSAGE);
        // One finding per lookup: an `sql` template inside it is the same lookup.
        return false;
      });
    }
  },
};

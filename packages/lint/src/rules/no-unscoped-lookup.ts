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

/** A comparison against the principal/owner anywhere in the handler counts as a manual check. */
const MANUAL_CHECK_PATTERN = /principal|owner|tenant/i;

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

function hasManualCheck(source: string, route: RouteInfo): boolean {
  let found = false;
  if (!route.handler.body) return false;
  walk(route.handler.body, (node) => {
    if (found) return false;
    if (node.type === 'BinaryExpression' && ['===', '!==', '==', '!='].includes(node.operator)) {
      found = MANUAL_CHECK_PATTERN.test(source.slice(node.start, node.end));
    }
    return !found;
  });
  return found;
}

export const noUnscopedLookup: RuleDefinition = {
  id: 'tupik/no-unscoped-lookup',
  defaultSeverity: 'warn',
  description: 'Database lookup by a route param without an owner/tenant filter or an `access.owner` rule (BOLA).',
  check({ routes, source, report }) {
    for (const route of routes) {
      if (route.ownerAccess || !route.handler.body || hasManualCheck(source, route)) continue;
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

import type { Node } from 'oxc-parser';
import { calledMethod, calleeObject, isCall, stringValue, unwrap, walk } from '../ast.js';
import { callName, createTaint, stringParts } from '../taint.js';
import type { RuleDefinition } from '../types.js';

/** Calls that take SQL text: drivers, query builders' raw escapes and the unsafe variants of ORMs. */
const SQL_METHODS = new Set(['query', 'execute', 'exec', 'prepare', 'raw', 'unsafe', 'run', 'all', 'get', 'first', 'batch', '$queryRaw', '$executeRaw', '$queryRawUnsafe', '$executeRawUnsafe']);
/** Escapes that take SQL text even when it does not look like a statement (`sql.raw(order)`). */
const RAW_METHODS = new Set(['raw', 'unsafe', '$queryRawUnsafe', '$executeRawUnsafe']);
const SQL_TEXT = /^\s*(select|insert\s+into|update|delete\s+from|with|replace\s+into|merge\s+into|create|alter|drop|truncate)\b|\b(select\s.+\sfrom|insert\s+into|update\s.+\sset|delete\s+from)\s/is;
/** A constant by convention (`TABLE`, `USERS_TABLE`). */
const CONSTANT_NAME = /^[A-Z][A-Z0-9_]*$/;

/** `ids.map(() => '?').join(',')`, `Array(n).fill('?').join()`: a list of placeholders, not values. */
function isPlaceholderList(node: Node): boolean {
  const target = unwrap(node);
  if (!isCall(target) || calledMethod(target) !== 'join') return false;
  const source = calleeObject(target);
  const inner = source ? unwrap(source) : undefined;
  if (!inner || !isCall(inner)) return false;
  const method = calledMethod(inner);
  const [first] = inner.arguments;
  if (method === 'fill') return /^[?$:@]/.test(stringValue(first) ?? '');
  if (method !== 'map' || !first) return false;
  const callback = unwrap(first);
  if (callback.type !== 'ArrowFunctionExpression' || !callback.body) return false;
  const parts = stringParts(callback.body);
  const head = parts?.[0];
  return head !== undefined && 'text' in head && /^[?$:@]/.test(head.text);
}

/**
 * A value the code fixed: a literal, a constant, a number or a placeholder list. Identifiers bound to strings are
 * expanded before this is asked (see `textParts`), so an identifier left here has no known value.
 */
function isFixed(node: Node): boolean {
  const target = unwrap(node);
  if (target.type === 'Literal') return true;
  if (isPlaceholderList(target)) return true;
  if (target.type === 'Identifier') return CONSTANT_NAME.test(target.name);
  if (target.type === 'MemberExpression' && !target.computed && target.property.type === 'Identifier') return target.property.name === 'length' || CONSTANT_NAME.test(target.property.name);
  if (target.type === 'ConditionalExpression') return isFixed(target.consequent) && isFixed(target.alternate);
  if (isCall(target)) return ['Number', 'parseInt', 'parseFloat', 'BigInt'].includes(callName(target) ?? '');
  return false;
}

/** Text that ends where an identifier goes (`FROM `, `INSERT INTO `, `JOIN "`): a table name cannot be a bound parameter. */
const IDENTIFIER_SLOT = /\b(from|into|update|join|table|index|truncate|references)\s+["`[]?$/i;

const FIX = 'Pass values as parameters (`prepare(sql).bind(value)`, `query(sql, [value])`, a `sql` tagged template) and pick identifiers such as column names from a fixed list.';

export const noSqlInjection: RuleDefinition = {
  id: 'tupik/no-sql-injection',
  defaultSeverity: 'error',
  category: 'security',
  cwe: 'CWE-89',
  description: 'SQL text built with string interpolation or concatenation instead of bound parameters.',
  check({ program, routes, report }) {
    const taint = createTaint(program, routes);
    const reported = new Set<Node>();
    walk(program, (node, ancestors) => {
      if (!isCall(node)) return;
      const method = callName(node);
      const [first] = node.arguments;
      if (method === undefined || !first || first.type === 'SpreadElement' || !SQL_METHODS.has(method)) return;
      // The SQL may be a string build, or a `const`/`let` holding one, including values added later with `+=`.
      const parts = taint.textParts(first, ancestors);
      if (!parts) {
        if (RAW_METHODS.has(method) && taint.flows(first, ancestors)) report(first, `Request data passed to \`${method}\` runs as SQL. ${FIX}`);
        return;
      }
      const text = parts.map((part) => ('text' in part ? part.text : '?')).join('');
      if (!RAW_METHODS.has(method) && !SQL_TEXT.test(text)) return;
      let before = '';
      for (const [index, part] of parts.entries()) {
        if ('text' in part) {
          before += part.text;
          continue;
        }
        const after = parts[index + 1];
        // After `FROM `/`INTO `, or as the qualifier of a column (`${table}.expires_at`).
        const inIdentifierSlot = IDENTIFIER_SLOT.test(before) || (after !== undefined && 'text' in after && /^["`\]]?\.[A-Za-z_"`[]/.test(after.text));
        before += '?';
        if (reported.has(part.expression)) continue;
        // A value read through a variable is checked where the variable is used: a guard on the variable covers it.
        const at = part.ancestors ?? ancestors;
        if (taint.isTainted(part.expression, at)) {
          if (taint.isGuarded(part.via ?? part.expression, ancestors)) continue;
          reported.add(part.expression);
          report(part.expression, `Request data interpolated into SQL text: the client can rewrite the statement (SQL injection). ${FIX}`);
        } else if (!inIdentifierSlot && !isFixed(part.expression)) {
          reported.add(part.expression);
          report(part.expression, `Value interpolated into SQL text: if any caller passes user input, it rewrites the statement (SQL injection). ${FIX}`);
        }
      }
    });
  },
};

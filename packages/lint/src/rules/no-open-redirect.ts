import type { Node } from 'oxc-parser';
import { calledMethod, isCall, keyName, memberPath, stringValue, unwrap, walk } from '../ast.js';
import { controlsOrigin, createTaint } from '../taint.js';
import type { RuleDefinition } from '../types.js';

const HEADER_SETTERS = new Set(['header', 'set', 'append', 'setHeader']);

/** `{ location: value }` inside `headers: {...}`, `new Headers({...})` or `setHeaders({...})`. */
function isHeadersObject(ancestors: readonly Node[]): boolean {
  const object = ancestors[ancestors.length - 1];
  const holder = ancestors[ancestors.length - 2];
  if (!object || !holder) return false;
  if (holder.type === 'Property') return keyName(holder.key)?.toLowerCase() === 'headers';
  if (holder.type === 'NewExpression') return memberPath(holder.callee) === 'Headers';
  return isCall(holder) && calledMethod(holder) === 'setHeaders';
}

export const noOpenRedirect: RuleDefinition = {
  id: 'tupik/no-open-redirect',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-601',
  description: 'Redirect whose destination comes from the request (ctx.redirect, Response.redirect or a Location header).',
  check({ program, routes, report }) {
    const taint = createTaint(program, routes, { sanitizer: (name) => name === 'encodeURIComponent' });
    const flag = (value: Node, scope: readonly Node[]): void => {
      if (!controlsOrigin(unwrap(value), scope, taint) || taint.isGuarded(value, scope)) return;
      report(
        value,
        'Redirect to a destination the client chose (open redirect): a link to your site can send the visitor to a phishing page, and `//host` or `/\\host` count as another site. ' +
          'Accept only a path that starts with a single `/` (`next.startsWith(\'/\') && !next.startsWith(\'//\') && !next.includes(\'\\\\\')`), or look the destination up in an allow-list.',
      );
    };
    walk(program, (node, ancestors) => {
      const scope = [...ancestors, node];
      if (isCall(node)) {
        const method = calledMethod(node);
        const [first, second] = node.arguments;
        if (method === 'redirect' && first && first.type !== 'SpreadElement') flag(first, scope);
        if (method !== undefined && HEADER_SETTERS.has(method) && second && second.type !== 'SpreadElement' && stringValue(first)?.toLowerCase() === 'location') flag(second, scope);
        return;
      }
      if (node.type === 'Property' && !node.method && keyName(node.key)?.toLowerCase() === 'location' && isHeadersObject(ancestors)) flag(node.value, scope);
    });
  },
};

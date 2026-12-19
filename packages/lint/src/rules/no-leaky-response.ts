import type { Node } from 'oxc-parser';
import { calledMethod, isCall, memberPath, unwrap, walk } from '../ast.js';
import { callName, isFunction } from '../taint.js';
import type { RuleDefinition } from '../types.js';

const RESPONDERS = new Set(['json', 'text', 'html']);
/** Whole environment objects. */
const ENV_OBJECT = /^(process\.env|Bun\.env|import\.meta\.env|Deno\.env|(\w+\.)*runtime\.env|env)$/;
/** A variable of the environment: `process.env.X`, `env.X`, `ctx.runtime.env.X`, `ctx.deps.env.X`. */
const ENV_MEMBER = /(^|\.)env\.([A-Za-z_][A-Za-z0-9_]*)$/;
const SECRET_NAME = /secret|token|api_?key|apikey|passw(or)?d|pwd|private_?key|access_?key|credential|signing_?key/i;
/** Connection strings carry the password inside the URL. */
const CONNECTION_NAME = /database_?url|db_?url|dsn$|connection_?string/i;
/** Variables meant for the browser by convention. */
const PUBLIC_NAME = /^(PUBLIC_|VITE_|NEXT_PUBLIC_)|(publishable|public)_?key|_?(url|uri|endpoint|name|header|field|id)$/i;
/** Calls that pass their argument through to the output. */
const TRANSPARENT = new Set(['stringify', 'String', 'assign', 'fromEntries']);

/** `memberPath`, plus chains rooted at `import.meta` (`import.meta.env.X`). */
function pathOf(node: Node): string | undefined {
  const path = memberPath(node);
  if (path !== undefined || node.type !== 'MemberExpression' || node.computed) return path;
  const object = unwrap(node.object);
  const base = object.type === 'MetaProperty' ? 'import.meta' : pathOf(object);
  return base === undefined ? undefined : `${base}.${node.property.name}`;
}

type Leak = { readonly node: Node; readonly message: string };

/** Leaks in a value that becomes the response; calls other than serializers are not entered. */
function findLeaks(root: Node): Leak[] {
  const leaks: Leak[] = [];
  walk(
    root,
    (node) => {
      if (isFunction(node)) return false;
      if (isCall(node)) return TRANSPARENT.has(callName(node) ?? '') ? undefined : false;
      // `env !== undefined`, `typeof env.X`, `!env.X` answer a question about the value; they do not send it.
      if (node.type === 'UnaryExpression' || (node.type === 'BinaryExpression' && node.operator !== '+')) return false;
      if (node.type !== 'MemberExpression' && node.type !== 'Identifier') return undefined;
      const path = pathOf(node);
      if (node.type === 'MemberExpression' && !node.computed && node.property.name === 'stack') {
        leaks.push({ node, message: 'A stack trace in the response shows file paths, dependency versions and the code path to an attacker. Log it on the server and answer with a stable error code (`ctx.fail(code)`, `application/problem+json`).' });
        return false;
      }
      if (path === undefined) return undefined;
      if (ENV_OBJECT.test(path) && path !== 'env') {
        leaks.push({ node, message: `The whole environment (\`${path}\`) goes into the response, with every secret in it. Send only the public values, by name.` });
        return false;
      }
      const variable = ENV_MEMBER.exec(path)?.[2];
      if (variable !== undefined && (CONNECTION_NAME.test(variable) || (SECRET_NAME.test(variable) && !PUBLIC_NAME.test(variable)))) {
        leaks.push({ node, message: `The secret \`${variable}\` goes into the response, so every client (and every cache and log on the way) holds it. Keep it on the server and send the result of using it.` });
      }
      return false;
    },
    true,
  );
  return leaks;
}

export const noLeakyResponse: RuleDefinition = {
  id: 'tupik/no-leaky-response',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-209',
  description: 'Response that carries a stack trace, the whole environment or a secret environment variable.',
  check({ program, routes, report }) {
    const reported = new Set<Node>();
    const flag = (value: Node | null | undefined): void => {
      for (const leak of value ? findLeaks(value) : []) {
        if (reported.has(leak.node)) continue;
        reported.add(leak.node);
        report(leak.node, leak.message);
      }
    };
    walk(program, (node) => {
      if (isCall(node)) {
        const [first] = node.arguments;
        if (RESPONDERS.has(calledMethod(node) ?? '') && node.arguments.length <= 2 && first) flag(first);
      } else if (node.type === 'NewExpression' && memberPath(node.callee) === 'Response') flag(node.arguments[0]);
    });
    // A handler's return value is serialized as the response body.
    for (const handler of new Set(routes.map((route) => route.handler))) {
      if (!handler.body) continue;
      if (handler.body.type !== 'BlockStatement') {
        flag(handler.body);
        continue;
      }
      walk(handler.body, (node) => {
        if (isFunction(node)) return false;
        if (node.type === 'ReturnStatement') {
          const value = node.argument ? unwrap(node.argument) : undefined;
          if (value && (value.type === 'ObjectExpression' || value.type === 'ArrayExpression' || value.type === 'TemplateLiteral' || value.type === 'MemberExpression')) flag(value);
        }
        return undefined;
      });
    }
  },
};

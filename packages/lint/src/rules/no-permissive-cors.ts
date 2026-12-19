import type { Node, ObjectExpression } from 'oxc-parser';
import { calledMethod, calleeObject, isCall, keyName, propertyOf, stringValue, unwrap, walk } from '../ast.js';
import { callName, createTaint, isFunction } from '../taint.js';
import type { AnyFunction } from '../taint.js';
import type { RuleDefinition } from '../types.js';

const ALLOW_ORIGIN = 'access-control-allow-origin';
const ALLOW_CREDENTIALS = 'access-control-allow-credentials';
const HEADER_SETTERS = new Set(['header', 'set', 'append', 'setHeader']);

const isTrue = (node: Node | undefined): boolean => {
  const value = node ? unwrap(node) : undefined;
  return value?.type === 'Literal' && (value.value === true || value.value === 'true');
};

/** `() => true`, `(origin) => true`, `function () { return true }`. */
function alwaysTrue(fn: AnyFunction): boolean {
  if (!fn.body) return false;
  if (fn.body.type !== 'BlockStatement') return isTrue(fn.body);
  const [only] = fn.body.body;
  return fn.body.body.length === 1 && only?.type === 'ReturnStatement' && isTrue(only.argument ?? undefined);
}

const identifierName = (node: Node | undefined): string | undefined => {
  const target = node ? unwrap(node) : undefined;
  return target?.type === 'Identifier' ? target.name : undefined;
};

/** A test on the origin that a look-alike host passes; returns what to say about it. */
function looseMatch(fn: AnyFunction): { node: Node; why: string } | undefined {
  const [param] = fn.params;
  if (param?.type !== 'Identifier' || !fn.body) return undefined;
  let found: { node: Node; why: string } | undefined;
  walk(fn.body, (node) => {
    if (found || !isCall(node)) return;
    const method = calledMethod(node);
    const receiver = calleeObject(node);
    const [first] = node.arguments;
    const onOrigin = identifierName(receiver) === param.name;
    const text = stringValue(first);
    if (onOrigin && method === 'includes' && text !== undefined) found = { node, why: `\`includes('${text}')\` also matches \`https://${text.replace(/^.*\/\//, '')}.attacker.example\`` };
    else if (onOrigin && method === 'startsWith' && text !== undefined) found = { node, why: `\`startsWith('${text}')\` also matches \`${text}.attacker.example\`` };
    else if (onOrigin && method === 'endsWith' && text !== undefined && !/^\.|:\/\//.test(text)) found = { node, why: `\`endsWith('${text}')\` also matches \`https://attacker${text}\`` };
    else if (method === 'test' && identifierName(first) === param.name && receiver) {
      const regex = unwrap(receiver);
      if (regex.type === 'Literal' && 'regex' in regex && !(regex.regex.pattern.startsWith('^') && regex.regex.pattern.endsWith('$'))) {
        found = { node, why: 'a pattern without both `^` and `$` matches the allowed host anywhere in a longer one' };
      }
    }
  });
  return found;
}

export const noPermissiveCors: RuleDefinition = {
  id: 'tupik/no-permissive-cors',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-942',
  description: 'CORS that trusts any origin with credentials, reflects the Origin header, or matches origins loosely.',
  check({ program, routes, report }) {
    const taint = createTaint(program, routes);
    const checkOptions = (options: ObjectExpression): void => {
      const origin = propertyOf(options, 'origin')?.value;
      const credentials = isTrue(propertyOf(options, 'credentials')?.value);
      const value = origin ? unwrap(origin) : undefined;
      if (credentials && (value === undefined || stringValue(value) === '*')) {
        report(origin ?? options, "`cors` with `credentials: true` and every origin allowed: `cors()` throws at startup for this pair, because any site could read the signed-in user's data. List the origins (`origin: ['https://app.example']`).");
        return;
      }
      if (value && isFunction(value)) {
        if (credentials && alwaysTrue(value)) {
          report(value, 'The origin check accepts every origin and `credentials: true` is on: any site can call the API as the signed-in visitor and read the answer. List the origins you trust.');
          return;
        }
        const loose = looseMatch(value);
        if (loose) report(loose.node, `Loose origin check: ${loose.why}. Compare the whole origin against a list (\`ALLOWED.has(origin)\`), or parse it and compare \`hostname\`.`);
      }
      if (credentials && isTrue(propertyOf(options, 'allowNullOrigin')?.value)) {
        report(propertyOf(options, 'allowNullOrigin')?.value ?? options, '`allowNullOrigin` with `credentials: true`: any page can send `Origin: null` from a sandboxed iframe and read the signed-in user\'s data.');
      }
    };
    walk(program, (node, ancestors) => {
      if (isCall(node)) {
        const [first, second] = node.arguments;
        if (callName(node) === 'cors' && first) {
          const options = unwrap(first);
          if (options.type === 'ObjectExpression') checkOptions(options);
          return;
        }
        // The Origin header copied back by hand.
        if (HEADER_SETTERS.has(calledMethod(node) ?? '') && second && second.type !== 'SpreadElement' && stringValue(first)?.toLowerCase() === ALLOW_ORIGIN && taint.flows(second, [...ancestors, node])) {
          report(second, 'The response copies the request `Origin` into `access-control-allow-origin`: every site is allowed, also with credentials. Use `cors({ origin: [...] })` from @tupik/middleware, which reflects only listed origins.');
        }
        return;
      }
      if (node.type !== 'ObjectExpression') return;
      const header = (name: string): Node | undefined => node.properties.find((p) => p.type === 'Property' && keyName(p.key)?.toLowerCase() === name);
      const allowOrigin = header(ALLOW_ORIGIN);
      const allowCredentials = header(ALLOW_CREDENTIALS);
      if (allowOrigin?.type !== 'Property') return;
      if (taint.flows(allowOrigin.value, [...ancestors, node])) {
        report(allowOrigin.value, 'The response copies the request `Origin` into `access-control-allow-origin`: every site is allowed, also with credentials. Use `cors({ origin: [...] })` from @tupik/middleware, which reflects only listed origins.');
      } else if (stringValue(allowOrigin.value) === '*' && allowCredentials?.type === 'Property' && isTrue(allowCredentials.value)) {
        report(allowOrigin.value, '`access-control-allow-origin: *` with `access-control-allow-credentials: true`: browsers refuse the pair, and the usual "fix" of reflecting the origin opens the API to every site. List the origins you trust.');
      }
    });
  },
};

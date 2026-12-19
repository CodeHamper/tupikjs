import type { Node, ObjectExpression } from 'oxc-parser';
import { calledMethod, isCall, keyName, propertyOf, stringValue, unwrap, walk } from '../ast.js';
import { callName, stringParts } from '../taint.js';
import type { RuleDefinition } from '../types.js';

/** Helpers that take `(name, value, options)` and write a cookie. */
const COOKIE_WRITERS = new Set(['setCookie', 'serializeCookie', 'cookie']);
/** Cookies that carry a login: readable by script or sent over HTTP, they are the account. */
const CREDENTIAL_COOKIE = /sess|sid|token|auth|jwt|refresh|login|remember|access/i;
const HEADER_SETTERS = new Set(['header', 'set', 'append', 'setHeader']);

function literal(object: ObjectExpression, name: string): { node: Node; value: unknown } | undefined {
  const property = propertyOf(object, name);
  const value = property ? unwrap(property.value) : undefined;
  return value?.type === 'Literal' ? { node: property?.value ?? value, value: value.value } : undefined;
}

export const noInsecureCookie: RuleDefinition = {
  id: 'tupik/no-insecure-cookie',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-614',
  description: 'Cookie written without Secure, HttpOnly or SameSite: the secure defaults turned off, or a raw Set-Cookie string missing them.',
  check({ program, report }) {
    const checkOptions = (options: ObjectExpression, cookieName: string | undefined): void => {
      const secure = literal(options, 'secure');
      const sameSite = literal(options, 'sameSite');
      const httpOnly = literal(options, 'httpOnly');
      if (secure?.value === false) {
        report(secure.node, '`secure: false` sends the cookie over plain HTTP, where anyone on the network reads it. Leave the default (`true`); for local development over HTTP, switch it by environment (`secure: env.NODE_ENV === \'production\'`).');
      }
      if (sameSite?.value === false) {
        report(sameSite.node, '`sameSite: false` drops the attribute, so the cookie rides on requests made by other sites (CSRF). Leave the default `\'Lax\'`, or use `\'Strict\'`.');
      }
      if (typeof sameSite?.value === 'string' && sameSite.value.toLowerCase() === 'none' && secure?.value === false) {
        report(sameSite.node, '`sameSite: \'None\'` needs `secure: true`; browsers reject the cookie otherwise.');
      }
      if (httpOnly?.value === false && cookieName !== undefined && CREDENTIAL_COOKIE.test(cookieName) && !/csrf|xsrf/i.test(cookieName)) {
        report(httpOnly.node, `\`httpOnly: false\` on "${cookieName}" lets page script read it, so one XSS takes the session. Leave the default (\`true\`); only a value the page must read (a CSRF token) needs it off.`);
      }
    };
    /** A `Set-Cookie` value written by hand: report the attributes it does not have. */
    const checkRaw = (value: Node): void => {
      const parts = stringParts(value);
      if (!parts || parts.every((part) => 'expression' in part)) return;
      const text = parts.map((part) => ('text' in part ? part.text : '\u0000')).join('');
      if (!/^[^=;\s]+=/.test(text)) return;
      // Deleting a cookie needs no protection.
      if (/max-age=0|expires=thu, 01 jan 1970/i.test(text)) return;
      const missing = ['HttpOnly', 'Secure', 'SameSite'].filter((attribute) => !new RegExp(`;\\s*${attribute}`, 'i').test(text));
      const name = text.slice(0, text.indexOf('='));
      if (/csrf|xsrf/i.test(name)) missing.splice(missing.indexOf('HttpOnly'), missing.includes('HttpOnly') ? 1 : 0);
      // The attributes may arrive in a dynamic tail (`${base}; ${flags}`).
      if (missing.length === 0 || /;\s*\u0000\s*$/.test(text)) return;
      report(value, `Set-Cookie written by hand without ${missing.join(', ')}. Use \`ctx.setCookie(name, value)\`, which sets Secure, HttpOnly and SameSite=Lax by default and encodes the value.`);
    };
    walk(program, (node, ancestors) => {
      if (isCall(node)) {
        const name = callName(node);
        const [first, second, third] = node.arguments;
        if (name !== undefined && COOKIE_WRITERS.has(name) && third) {
          const options = unwrap(third);
          if (options.type === 'ObjectExpression') checkOptions(options, stringValue(first));
        }
        if (HEADER_SETTERS.has(calledMethod(node) ?? '') && second && second.type !== 'SpreadElement' && stringValue(first)?.toLowerCase() === 'set-cookie') checkRaw(second);
        return;
      }
      if (node.type === 'Property' && !node.method && keyName(node.key)?.toLowerCase() === 'set-cookie') {
        checkRaw(node.value);
        return;
      }
      // `session({ cookie: { secure: false } })` and similar option objects.
      if (node.type === 'Property' && !node.method && keyName(node.key) === 'cookie') {
        const options = unwrap(node.value);
        const holder = ancestors[ancestors.length - 2];
        if (options.type === 'ObjectExpression' && holder && isCall(holder)) checkOptions(options, stringValue(propertyOf(options, 'name')?.value) ?? 'session');
      }
    });
  },
};

import type { Node } from 'oxc-parser';
import { isCall, keyName, memberPath, nameWords, walk } from '../ast.js';
import { isFunction } from '../taint.js';
import type { RuleDefinition } from '../types.js';

/** Words that name a value an attacker must not guess. */
const SECRET_WORDS = new Set(['token', 'secret', 'password', 'passwd', 'nonce', 'salt', 'otp', 'csrf', 'xsrf', 'session', 'sid', 'apikey', 'jwt', 'credential', 'signature']);
/** `code` and `key` count only next to one of these (`resetCode`, `inviteCode`, `apiKey`, `signingKey`). */
const QUALIFIERS = new Set(['verification', 'verify', 'reset', 'auth', 'access', 'invite', 'confirm', 'confirmation', 'recovery', 'login', 'api', 'signing', 'private', 'encryption', 'secret', 'magic', 'one', 'time']);

function namesSecret(name: string | undefined): boolean {
  if (name === undefined) return false;
  const parts = nameWords(name);
  if (parts.some((part) => SECRET_WORDS.has(part))) return true;
  return parts.some((part) => part === 'code' || part === 'key' || part === 'id') && parts.some((part) => QUALIFIERS.has(part) || part === 'session') && !parts.includes('react');
}

/** Name a node gives to its value: `const x =`, `{ x: }`, `x =`, `function x`, `x() {}`. */
function nameOf(node: Node): string | undefined {
  if (node.type === 'VariableDeclarator') return node.id.type === 'Identifier' ? node.id.name : undefined;
  if (node.type === 'Property' || node.type === 'PropertyDefinition' || node.type === 'MethodDefinition') return keyName(node.key);
  if (node.type === 'AssignmentExpression') {
    const path = memberPath(node.left);
    return path?.slice(path.lastIndexOf('.') + 1);
  }
  if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression') return node.id?.name;
  return undefined;
}

export const noInsecureRandom: RuleDefinition = {
  id: 'tupik/no-insecure-random',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-338',
  description: 'Math.random() used for a token, secret, password, nonce, salt or session id.',
  check({ program, report }) {
    walk(program, (node, ancestors) => {
      if (!isCall(node) || memberPath(node.callee) !== 'Math.random') return;
      // Names up to the function that holds the call, plus the name of that function.
      let crossed = false;
      for (let i = ancestors.length - 1; i >= 0; i--) {
        const ancestor = ancestors[i];
        if (!ancestor) continue;
        if (crossed && !isFunction(ancestors[i + 1] ?? ancestor)) break;
        const name = nameOf(ancestor);
        if (namesSecret(name)) {
          report(
            node,
            `\`Math.random()\` builds "${name}": its output is predictable from a few samples, so the value can be guessed. ` +
              'Use `crypto.randomUUID()`, `crypto.getRandomValues(new Uint8Array(32))` or `randomBytes(32)`.',
          );
          return;
        }
        if (isFunction(ancestor)) {
          if (crossed) break;
          crossed = true;
        }
      }
    });
  },
};

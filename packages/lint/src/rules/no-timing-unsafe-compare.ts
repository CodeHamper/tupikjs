import type { Node } from 'oxc-parser';
import { calledMethod, calleeObject, isCall, memberPath, nameWords, stringValue, unwrap, walk } from '../ast.js';
import type { RuleDefinition } from '../types.js';

/** Last word of a name that holds a secret to be checked. */
const SECRET_WORDS = new Set(['signature', 'hmac', 'secret', 'apikey', 'password', 'passwd', 'csrf', 'xsrf', 'otp']);
/** Words that mark two copies typed by the same person, not a secret check (`password !== confirmPassword`). */
const SAME_PERSON = new Set(['confirm', 'confirmation', 'repeat', 'retype', 'again', 'new', 'old', 'previous']);
const SECRET_HEADER = /signature|hmac|authorization|x-api-key|token|secret/i;

type Strength = 'strong' | 'weak';

/** What a side of the comparison is, if its name says it is a secret. */
function secretSide(node: Node): { what: string; strength: Strength; words: readonly string[] } | undefined {
  const target = unwrap(node);
  if (isCall(target)) {
    // `ctx.req.headers.get('x-signature')`.
    const header = calledMethod(target) === 'get' ? stringValue(target.arguments[0]) : undefined;
    const receiver = calleeObject(target);
    if (header !== undefined && SECRET_HEADER.test(header) && receiver && /headers$/i.test(memberPath(receiver) ?? '')) return { what: `the "${header}" header`, strength: 'strong', words: [] };
    return undefined;
  }
  const path = memberPath(target);
  if (path === undefined) return undefined;
  const name = path.slice(path.lastIndexOf('.') + 1);
  const words = nameWords(name);
  const last = words[words.length - 1] ?? '';
  const previous = words[words.length - 2];
  const what = `"${name}"`;
  if (SECRET_WORDS.has(last) || (last === 'key' && previous === 'api') || (last === 'hash' && previous === 'password')) return { what, strength: 'strong', words };
  // `token` alone is also a word of a grammar or a header list, so it needs a qualifier or a secret on the other side.
  if (last === 'token') return { what, strength: words.length > 1 ? 'strong' : 'weak', words };
  return undefined;
}

/** A side that makes the comparison harmless: a literal, `undefined`, `null`, or a `typeof`. */
function isTrivial(node: Node): boolean {
  const target = unwrap(node);
  if (target.type === 'Literal' || target.type === 'TemplateLiteral') return true;
  if (target.type === 'Identifier') return target.name === 'undefined';
  return target.type === 'UnaryExpression';
}

export const noTimingUnsafeCompare: RuleDefinition = {
  id: 'tupik/no-timing-unsafe-compare',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-208',
  description: 'Signature, token, API key or password compared with === or !== instead of a constant-time comparison.',
  check({ program, report }) {
    walk(program, (node) => {
      if (node.type !== 'BinaryExpression' || !['===', '!==', '==', '!='].includes(node.operator)) return;
      if (isTrivial(node.left) || isTrivial(node.right)) return;
      const sides = [secretSide(node.left), secretSide(node.right)];
      const strong = sides.find((side) => side?.strength === 'strong');
      const subject = strong ?? (sides[0] && sides[1] ? sides[0] : undefined);
      if (!subject) return;
      const otherWords = [node.left, node.right].flatMap((side) => nameWords(memberPath(side)?.split('.').pop() ?? ''));
      if (otherWords.some((word) => SAME_PERSON.has(word))) return;
      report(
        node,
        `${subject.what} is compared with \`${node.operator}\`, which stops at the first different character: the response time tells an attacker how much of the value is right. ` +
          'Compare in constant time (`timingSafeEqual` from `node:crypto` on equal-length buffers, or `crypto.subtle.verify` for an HMAC); for webhooks use `webhookSignature` from @tupik/middleware.',
      );
    });
  },
};

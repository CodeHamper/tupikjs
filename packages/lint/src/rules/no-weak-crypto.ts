import type { Node } from 'oxc-parser';
import { calledMethod, isCall, keyName, memberPath, propertyOf, stringValue, unwrap, walk } from '../ast.js';
import { callName, createTaint } from '../taint.js';
import type { Taint } from '../taint.js';
import type { RuleDefinition } from '../types.js';

const WEAK_HASH = /^(md2|md4|md5|sha-?1|ripemd-?160|rmd160)$/i;
const WEAK_HMAC = /^(md2|md4|md5)$/i;
const WEAK_CIPHER = /^(des|des3|3des|rc2|rc4|bf|blowfish|idea|cast|seed)(-|$)|-ecb$/i;
const IV_CALLS = new Set(['createCipheriv', 'createDecipheriv']);
const NO_IV_CALLS = new Set(['createCipher', 'createDecipher']);

/** A value fixed in the code: a string, a list of numbers, or a zero-filled buffer. */
function isStaticBytes(node: Node | undefined, ancestors: readonly Node[], taint: Taint, depth = 0): boolean {
  if (!node || depth > 2) return false;
  const target = unwrap(node);
  if (stringValue(target) !== undefined) return true;
  if (target.type === 'ArrayExpression') return target.elements.every((element) => element !== null && unwrap(element).type === 'Literal');
  if (target.type === 'Identifier') return isStaticBytes(taint.initOf(target, ancestors), ancestors, taint, depth + 1);
  const [first] = target.type === 'CallExpression' || target.type === 'NewExpression' ? target.arguments : [];
  if (isCall(target)) {
    const path = memberPath(target.callee) ?? '';
    if (path === 'Buffer.alloc') return target.arguments.length === 1;
    if (path === 'Buffer.from' || /Array\.(from|of)$/.test(path)) return isStaticBytes(first, ancestors, taint, depth + 1);
    if (calledMethod(target) === 'encode') return isStaticBytes(first, ancestors, taint, depth + 1);
    return false;
  }
  if (target.type === 'NewExpression' && /^(Uint8Array|ArrayBuffer|Uint8ClampedArray)$/.test(memberPath(target.callee) ?? '')) {
    const size = first ? unwrap(first) : undefined;
    return size === undefined || (size.type === 'Literal' && typeof size.value === 'number') || isStaticBytes(first, ancestors, taint, depth + 1);
  }
  return false;
}

const IV_FIX = 'Generate a fresh one per message (`crypto.getRandomValues(new Uint8Array(12))`, `randomBytes(12)`) and store it next to the ciphertext.';

export const noWeakCrypto: RuleDefinition = {
  id: 'tupik/no-weak-crypto',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-327',
  description: 'Broken or misused cryptography: MD5/SHA-1 digests, DES/RC4/ECB ciphers, a fixed IV or nonce, or the JWT "none" algorithm.',
  check({ program, routes, report }) {
    const taint = createTaint(program, routes);
    walk(program, (node, ancestors) => {
      if (node.type === 'Property' && !node.method) {
        const key = keyName(node.key);
        const value = unwrap(node.value);
        const none = (item: Node | null): boolean => item !== null && stringValue(item)?.toLowerCase() === 'none';
        if ((key === 'algorithms' && value.type === 'ArrayExpression' && value.elements.some(none)) || ((key === 'alg' || key === 'algorithm') && none(value))) {
          report(node.value, 'The JWT algorithm `none` means no signature: anyone writes a token with any claims. Name the signing algorithms you issue (`algorithms: [\'HS256\']`).');
        }
        return;
      }
      if (!isCall(node)) return;
      const name = callName(node);
      const [first, , third] = node.arguments;
      const algorithm = stringValue(first);
      if (name === 'createHash' && algorithm !== undefined && WEAK_HASH.test(algorithm)) {
        report(first ?? node, `\`${algorithm}\` has practical collisions, so it does not protect integrity, signatures or passwords. Use SHA-256 (\`createHash('sha256')\`, \`crypto.subtle.digest('SHA-256', data)\`); for passwords use @tupik/password. As a cache key or ETag it is harmless: silence the line.`);
        return;
      }
      if (name === 'createHmac' && algorithm !== undefined && WEAK_HMAC.test(algorithm)) {
        report(first ?? node, `HMAC with \`${algorithm}\` is not accepted for new signatures. Use \`createHmac('sha256', key)\`.`);
        return;
      }
      if (name === 'digest' && /(^|\.)subtle$/.test(memberPath(node.callee)?.replace(/\.digest$/, '') ?? '')) {
        const target = first ? unwrap(first) : undefined;
        const digest = target?.type === 'ObjectExpression' ? stringValue(propertyOf(target, 'name')?.value) : stringValue(first);
        if (digest !== undefined && WEAK_HASH.test(digest)) report(first ?? node, `\`${digest}\` has practical collisions, so it does not protect integrity or signatures. Use \`'SHA-256'\`.`);
        return;
      }
      if (name !== undefined && NO_IV_CALLS.has(name)) {
        report(node, `\`${name}\` derives the key with one MD5 pass and uses no IV, and current runtimes removed it. Use \`createCipheriv('aes-256-gcm', key, iv)\` with a random IV.`);
        return;
      }
      if (name !== undefined && IV_CALLS.has(name)) {
        if (algorithm !== undefined && WEAK_CIPHER.test(algorithm)) {
          report(first ?? node, `\`${algorithm}\` is a broken cipher or mode (ECB shows repeated blocks; DES, RC4 and Blowfish have short keys or known breaks). Use \`aes-256-gcm\`.`);
        } else if (name === 'createCipheriv' && third && isStaticBytes(third, ancestors, taint)) {
          report(third, `Fixed IV: the same key and IV for two messages leaks their relation, and with GCM or CTR it gives away the key stream. ${IV_FIX}`);
        }
        return;
      }
      // WebCrypto: `subtle.encrypt({ name: 'AES-GCM', iv }, key, data)`.
      if (name === 'encrypt' && first) {
        const params = unwrap(first);
        if (params.type !== 'ObjectExpression' || !/^AES-/i.test(stringValue(propertyOf(params, 'name')?.value) ?? '')) return;
        const iv = propertyOf(params, 'iv') ?? propertyOf(params, 'counter');
        if (iv && isStaticBytes(iv.value, ancestors, taint)) report(iv.value, `Fixed IV: the same key and IV for two messages leaks their relation, and with GCM or CTR it gives away the key stream. ${IV_FIX}`);
      }
    });
  },
};

import type { Node } from 'oxc-parser';
import { keyName, memberPath, stringValue, walk } from '../ast.js';
import type { RuleDefinition } from '../types.js';

/** Well-known credential formats, flagged wherever the string appears. */
interface SecretPattern {
  readonly name: string;
  readonly pattern: RegExp;
}

export const SECRET_PATTERNS: readonly SecretPattern[] = [
  { name: 'Stripe secret key', pattern: /^(sk|rk)_(live|test)_[0-9a-zA-Z]{16,}$/ },
  { name: 'Stripe live publishable key', pattern: /^pk_live_[0-9a-zA-Z]{16,}$/ },
  { name: 'GitHub token', pattern: /^(ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{30,}$|^github_pat_[0-9A-Za-z_]{40,}$/ },
  { name: 'AWS access key id', pattern: /^(AKIA|ASIA)[0-9A-Z]{16}$/ },
  { name: 'Slack token', pattern: /^xox[abposr]-[0-9A-Za-z-]{10,}$/ },
  { name: 'Google API key', pattern: /^AIza[0-9A-Za-z_-]{35}$/ },
  { name: 'OpenAI/Anthropic API key', pattern: /^sk-(proj-|ant-)?[0-9A-Za-z_-]{20,}$/ },
  { name: 'private key', pattern: /-----BEGIN (RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/ },
  { name: 'JSON Web Token', pattern: /^eyJ[0-9A-Za-z_-]{8,}\.eyJ[0-9A-Za-z_-]{8,}\.[0-9A-Za-z_-]{8,}$/ },
];

/** Names that hold a secret (`jwtSecret`, `API_KEY`, `password`, `privateKey`, ...). */
const SECRET_NAME = /secret|token|api_?key|apikey|passw(or)?d|pwd|private_?key|access_?key|credential|signing_?key|jwt_?key|auth_?key/i;
/** Names that only describe where a secret lives (`tokenUrl`, `secretName`, `passwordField`). */
const DESCRIPTOR_NAME = /(url|uri|endpoint|path|name|field|header|label|type|prefix|length|env|var|key_?id|placeholder|regex|pattern)$/i;
/** Obvious non-secrets: placeholders, URLs, paths and sentences. */
const PLACEHOLDER = /^(x+|\*+|\.+|changeme|change[-_]me|replace[-_]?me|your[-_ ].*|<.*>|\$\{.*\}|example.*|dummy.*|placeholder|todo|test)$|:\/\/|^[./~]|\s/i;
/** An environment variable name (`JWT_SECRET`), not its value. */
const ENV_NAME = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/;
/** A CSS custom property (`--color-primary`), the usual value of a design "token". */
const CSS_VARIABLE = /^--[A-Za-z0-9-]+$/;
const MIN_SECRET_LENGTH = 16;
const MIN_ENTROPY_BITS = 3.5;

/** Shannon entropy in bits per character. */
export function entropy(value: string): number {
  const counts = new Map<string, number>();
  for (const char of value) counts.set(char, (counts.get(char) ?? 0) + 1);
  let bits = 0;
  for (const count of counts.values()) {
    const p = count / value.length;
    bits -= p * Math.log2(p);
  }
  return bits;
}

function knownFormat(value: string): string | undefined {
  return SECRET_PATTERNS.find(({ pattern }) => pattern.test(value))?.name;
}

function looksRandom(value: string): boolean {
  return (
    value.length >= MIN_SECRET_LENGTH &&
    !PLACEHOLDER.test(value) &&
    !ENV_NAME.test(value) &&
    !CSS_VARIABLE.test(value) &&
    entropy(value) >= MIN_ENTROPY_BITS
  );
}

/** `(name, value)` pairs: declarations, properties, assignments, defaults and class fields. */
function namedValue(node: Node): readonly [string | undefined, Node | null | undefined] | undefined {
  switch (node.type) {
    case 'VariableDeclarator':
      return [node.id.type === 'Identifier' ? node.id.name : undefined, node.init];
    case 'Property':
      return node.method ? undefined : [keyName(node.key), node.value];
    case 'PropertyDefinition':
      return [keyName(node.key), node.value];
    case 'AssignmentExpression': {
      const path = memberPath(node.left);
      return [path?.slice(path.lastIndexOf('.') + 1), node.right];
    }
    case 'AssignmentPattern':
      return [node.left.type === 'Identifier' ? node.left.name : undefined, node.right];
    default:
      return undefined;
  }
}

const fix = 'Read it from the environment or a secret binding (`env.JWT_SECRET`, `wrangler secret put`, `process.env`) and rotate the exposed value.';

export const noHardcodedSecret: RuleDefinition = {
  id: 'tupik/no-hardcoded-secret',
  defaultSeverity: 'error',
  category: 'security',
  cwe: 'CWE-798',
  description: 'String literal that looks like a credential (known key format, or a random value assigned to a secret/token/key/password name).',
  check({ program, report }) {
    walk(program, (node) => {
      const pair = namedValue(node);
      if (pair) {
        const [name, valueNode] = pair;
        const value = stringValue(valueNode);
        if (valueNode && value !== undefined && name && SECRET_NAME.test(name) && !DESCRIPTOR_NAME.test(name) && !knownFormat(value) && looksRandom(value)) {
          report(valueNode, `Hardcoded secret in "${name}": anyone with the code (repository, bundle, logs) can use it. ${fix}`);
        }
        return;
      }
      // Known formats are flagged on the literal itself (the named check above skips them).
      if (node.type !== 'Literal' && node.type !== 'TemplateLiteral') return;
      const value = stringValue(node);
      const format = value === undefined ? undefined : knownFormat(value);
      if (format) report(node, `Hardcoded ${format}: anyone with the code (repository, bundle, logs) can use it. ${fix}`);
    });
  },
};

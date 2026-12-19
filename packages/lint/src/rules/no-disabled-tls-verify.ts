import { keyName, memberPath, stringValue, unwrap, walk } from '../ast.js';
import { isFunction } from '../taint.js';
import type { RuleDefinition } from '../types.js';

const ENV_FLAG = 'NODE_TLS_REJECT_UNAUTHORIZED';
const FIX = 'Trust the certificate instead: pass the CA (`ca: readFileSync(...)`, `NODE_EXTRA_CA_CERTS`), or fix the host name on the certificate.';

export const noDisabledTlsVerify: RuleDefinition = {
  id: 'tupik/no-disabled-tls-verify',
  defaultSeverity: 'error',
  category: 'security',
  cwe: 'CWE-295',
  description: 'TLS certificate verification turned off (rejectUnauthorized: false, NODE_TLS_REJECT_UNAUTHORIZED=0, an empty checkServerIdentity).',
  check({ program, report }) {
    const isOff = (value: unknown): boolean => value === false || value === 0 || value === '0';
    walk(program, (node) => {
      if (node.type === 'Property' && !node.method) {
        const key = keyName(node.key);
        const value = unwrap(node.value);
        if (key === 'rejectUnauthorized' && value.type === 'Literal' && value.value === false) {
          report(node, `\`rejectUnauthorized: false\` accepts any certificate, so anyone on the path can read and change the traffic (and the credentials in it). ${FIX}`);
        } else if (key === ENV_FLAG && value.type === 'Literal' && isOff(value.value)) {
          report(node, `\`${ENV_FLAG}=0\` turns certificate checks off for every connection of the process. ${FIX}`);
        } else if (key === 'checkServerIdentity' && isFunction(value) && value.body?.type === 'BlockStatement' && value.body.body.length === 0) {
          report(node, `An empty \`checkServerIdentity\` accepts a certificate issued to any host. ${FIX}`);
        } else if (key === 'checkServerIdentity' && value.type === 'ArrowFunctionExpression' && value.body && value.body.type !== 'BlockStatement' && (memberPath(value.body) === 'undefined' || unwrap(value.body).type === 'Literal')) {
          report(node, `A \`checkServerIdentity\` that always passes accepts a certificate issued to any host. ${FIX}`);
        }
        return;
      }
      if (node.type !== 'AssignmentExpression' || memberPath(node.left) !== `process.env.${ENV_FLAG}`) return;
      const assigned = unwrap(node.right);
      if (assigned.type === 'Literal' && (isOff(assigned.value) || stringValue(assigned) === 'false')) {
        report(node, `\`${ENV_FLAG}=0\` turns certificate checks off for every connection of the process. ${FIX}`);
      }
    });
  },
};

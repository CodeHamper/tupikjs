import type { Node } from 'oxc-parser';
import { calledMethod, calleeObject, isCall, memberPath, stringValue, unwrap, walk } from '../ast.js';
import type { RuleDefinition } from '../types.js';

const LOG_METHODS = new Set(['log', 'info', 'warn', 'error', 'debug', 'trace', 'fatal']);
/** `console`, `logger`, `log`, `ctx.logger`, `this.log`, ... */
const LOGGER_PATTERN = /(^|\.)(console|logger|log)$/i;

/** What a logged expression may leak, each with how to fix it. */
interface SensitiveRead {
  readonly test: (path: string) => boolean;
  readonly what: string;
}

const REQUEST_ROOT = /^(ctx|c|context|req|request|event)$|\.(req|request|raw)$/;
const SECRET_NAME = /^(token|access_?token|refresh_?token|id_?token|cookies?|authorization|password|passwd|secret|client_?secret|api_?key|session_?id|jwt)$/i;
const SENSITIVE_HEADERS = new Set(['authorization', 'proxy-authorization', 'cookie', 'set-cookie', 'x-api-key']);

const SENSITIVE_READS: readonly SensitiveRead[] = [
  { what: 'the request body', test: (path) => /^(.+)\.body$/.test(path) && REQUEST_ROOT.test(path.slice(0, -'.body'.length)) },
  { what: 'the request headers', test: (path) => /^(.+)\.headers$/.test(path) && REQUEST_ROOT.test(path.slice(0, -'.headers'.length)) },
  { what: 'a credential', test: (path) => SECRET_NAME.test(path.slice(path.lastIndexOf('.') + 1)) },
];

/** First sensitive read logged by `argument`, if any. */
function sensitiveRead(argument: Node): string | undefined {
  let found: string | undefined;
  walk(
    argument,
    (node) => {
      if (found) return false;
      const target = unwrap(node);
      if (isCall(target) && calledMethod(target) === 'get') {
        const header = stringValue(target.arguments[0])?.toLowerCase();
        const receiver = calleeObject(target);
        if (header && SENSITIVE_HEADERS.has(header) && receiver && /headers$/i.test(memberPath(receiver) ?? '')) {
          found = `the "${header}" header`;
          return false;
        }
      }
      if (target.type !== 'Identifier' && target.type !== 'MemberExpression') return undefined;
      const path = memberPath(target);
      if (path === undefined) return undefined;
      found = SENSITIVE_READS.find((read) => read.test(path))?.what;
      // A member chain is judged as a whole (`token.length` is not the token).
      return target.type === 'MemberExpression' ? false : undefined;
    },
    true,
  );
  return found;
}

export const noLogRequestData: RuleDefinition = {
  id: 'tupik/no-log-request-data',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-532',
  description: 'console/logger call that writes the request body, headers, cookies, tokens or passwords to the logs.',
  check({ program, report }) {
    walk(program, (node) => {
      if (!isCall(node)) return;
      const method = calledMethod(node);
      const receiver = calleeObject(node);
      if (method === undefined || !LOG_METHODS.has(method) || !receiver || !LOGGER_PATTERN.test(memberPath(receiver) ?? '')) return;
      for (const argument of node.arguments) {
        const what = sensitiveRead(argument);
        if (!what) continue;
        report(
          argument,
          `Logging ${what}: logs are kept, shipped and read by more people than the database, so credentials and personal data leak there. ` +
            'Log an allow-list of safe fields (request id, route, status) or redact first (`createLogger({ redact })` from @tupik/infra).',
        );
        break;
      }
    });
  },
};

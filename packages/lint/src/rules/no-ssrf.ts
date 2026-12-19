import { isCall, memberPath, unwrap, walk } from '../ast.js';
import { moduleImports } from '../imports.js';
import { controlsOrigin, createTaint } from '../taint.js';
import type { RuleDefinition } from '../types.js';

/** HTTP clients whose first argument is the URL. */
const CLIENTS = /^((globalThis|window|self)\.)?(fetch|\$fetch|ofetch|axios|got|ky)$|^(axios|got|ky|ofetch|superagent|needle)\.(get|post|put|patch|delete|head|request)$/;
const HTTP_MODULES = new Set(['http', 'https', 'node:http', 'node:https', 'http2', 'node:http2']);
const HTTP_CALLS = new Set(['get', 'request', 'connect']);

export const noSsrf: RuleDefinition = {
  id: 'tupik/no-ssrf',
  defaultSeverity: 'warn',
  category: 'security',
  cwe: 'CWE-918',
  description: 'Outbound request whose host comes from the request (fetch of a URL the client chose).',
  check({ program, routes, report }) {
    const taint = createTaint(program, routes, { sanitizer: (name) => name === 'encodeURIComponent' });
    const http = moduleImports(program, HTTP_MODULES);
    walk(program, (node, ancestors) => {
      if (!isCall(node)) return;
      const [first] = node.arguments;
      if (!first || first.type === 'SpreadElement') return;
      const path = memberPath(node.callee) ?? '';
      const imported = http.resolve(node);
      const isClient = CLIENTS.test(path) || (imported !== undefined && HTTP_CALLS.has(imported));
      if (!isClient) return;
      const scope = [...ancestors, node];
      // `fetch(new Request(url))` and `fetch(new URL(path, base))` are judged by the URL inside.
      if (!controlsOrigin(unwrap(first), scope, taint) || taint.isGuarded(first, scope)) return;
      report(
        first,
        'The server requests a URL whose host comes from the client (SSRF): it can be pointed at internal services, cloud metadata (`169.254.169.254`) or `localhost`. ' +
          'Keep the origin fixed and take only a path or id from the request, or check the parsed `hostname` against an allow-list before the call (and do not follow redirects blindly).',
      );
    });
  },
};

import type { StandardSchemaV1 } from '@tupik/core';
import { buildRequest } from './request.js';
import { readResponse } from './response.js';
import { fillPath } from './routes.js';
import type {
  Contract,
  ContractApp,
  ContractResult,
  ContractRoute,
  ExpectProblemOptions,
  InjectResponse,
  ProblemDetails,
} from './types.js';

const CONTRACT_BASE_URL = 'http://test.local';

/**
 * Validates `value` with a Standard Schema; resolves when valid, otherwise
 * rejects with an Error listing every issue (with its JSON pointer).
 */
export async function expectValid(schema: StandardSchemaV1, value: unknown, label = 'value'): Promise<void> {
  const result = await schema['~standard'].validate(value);
  if (result.issues === undefined) return;

  const lines = result.issues.map((issue) => {
    const pointer = toPointer(issue.path);
    return '  - ' + (pointer === '' ? '' : pointer + ': ') + issue.message;
  });
  throw new Error(
    'Expected ' + label + ' to match schema, got ' + result.issues.length + ' issue(s):\n' + lines.join('\n'),
  );
}

/**
 * Asserts an RFC 9457 `application/problem+json` response (optionally with a
 * given status and `type`) and returns the parsed Problem Details. Takes a
 * `Response` (its body is read) or the `InjectResponse` of `createTestApp`.
 */
export async function expectProblem(response: Response | InjectResponse, expected: ExpectProblemOptions = {}): Promise<ProblemDetails> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('application/problem+json')) {
    throw new Error(
      'Expected content-type application/problem+json, got ' + (contentType === '' ? '(none)' : contentType) +
        ' (status ' + response.status + ')',
    );
  }
  if (expected.status !== undefined && response.status !== expected.status) {
    throw new Error('Expected problem status ' + expected.status + ', got ' + response.status);
  }

  const text = typeof response.text === 'string' ? response.text : await response.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Expected a JSON problem body, got: ' + truncate(text));
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Expected a problem object, got: ' + truncate(text));
  }
  // Shape is the server's claim (problem+json); members are only asserted
  // where the caller asked, like `Response.json()` callers do.
  const problem = parsed as ProblemDetails;
  if (expected.type !== undefined && problem.type !== expected.type) {
    throw new Error('Expected problem type ' + expected.type + ', got ' + String(problem.type));
  }
  return problem;
}

/**
 * Sends `contract`'s request through the app in-process, then checks the
 * response against the route's declared `schema.response[status]`.
 *
 * - throws when no route matches `method` + `path`;
 * - throws when `expect.status` is given and differs from the actual status;
 * - throws when the route declares `schema.response` but not for the status;
 * - validates the JSON body (skipped when the body is empty, e.g. 204).
 *
 * The returned `response` is unread (the body is read from a clone).
 */
export async function expectContract(app: ContractApp, contract: Contract): Promise<ContractResult> {
  const route = findRoute(app.routes, contract.method, contract.path);
  if (route === undefined) {
    const known = app.routes.map((entry) => entry.method + ' ' + entry.path).join(', ');
    throw new Error(
      'No route registered for ' + contract.method + ' ' + contract.path + ' (routes: ' + (known === '' ? 'none' : known) + ')',
    );
  }

  const request = contract.request ?? {};
  const response = await app.fetch(
    buildRequest(CONTRACT_BASE_URL, {
      method: contract.method,
      path: requestPath(route.path, contract.path),
      ...(request.headers === undefined ? {} : { headers: request.headers }),
      ...(request.body === undefined ? {} : { body: request.body }),
      ...(request.query === undefined ? {} : { query: request.query }),
    }),
  );

  const label = contract.method + ' ' + contract.path;
  const expectedStatus = contract.expect?.status;
  if (expectedStatus !== undefined && response.status !== expectedStatus) {
    throw new Error('Expected ' + label + ' to respond ' + expectedStatus + ', got ' + response.status);
  }
  const status = expectedStatus ?? response.status;

  const { body } = await readResponse<unknown>(response.clone());

  const declared = route.schema?.response;
  if (declared === undefined) return { response, body };

  const schema = declared[status];
  if (schema === undefined) {
    const statuses = Object.keys(declared).join(', ');
    throw new Error(
      label + ' responded ' + status + ', but the route only declares response schemas for: ' + statuses,
    );
  }
  if (body !== undefined) {
    if (body instanceof Uint8Array) {
      throw new Error(label + ' declares a response schema for ' + status + ' but returned a non-JSON body');
    }
    await expectValid(schema, body, 'response.body');
  }
  return { response, body };
}

/**
 * Compile-time assertion: `expectType<User>(value)` fails type-checking when
 * `value` is not assignable to `User`. Does nothing at runtime.
 */
export function expectType<T>(value: T): void {
  void value;
}

function findRoute(routes: readonly ContractRoute[], method: string, path: string): ContractRoute | undefined {
  const exact = routes.find((route) => route.method === method && route.path === path);
  if (exact !== undefined) return exact;
  const segments = splitPath(path);
  return routes.find((route) => route.method === method && matchPattern(splitPath(route.path), segments));
}

/**
 * The request path for a contract path. A capture written as in the route
 * pattern (`:id`, `*rest`) is a placeholder, not a value: it is sent as
 * `fillPath` sends it (`test-id`, `test-wildcard`).
 */
function requestPath(routePath: string, path: string): string {
  // The query is not a path segment: placeholders are filled in the pathname and the query is sent as written.
  const at = path.indexOf('?');
  const pathname = at === -1 ? path : path.slice(0, at);
  const search = at === -1 ? '' : path.slice(at);
  const pattern = routePath.split('/');
  const filled = pathname
    .split('/')
    .map((segment, index) => {
      const part = pattern[index];
      const isCapture = part !== undefined && (part.startsWith(':') || part.startsWith('*'));
      return isCapture && segment === part ? fillPath(part) : segment;
    })
    .join('/');
  return filled + search;
}

function splitPath(path: string): string[] {
  const pathname = path.split('?')[0] ?? '';
  return pathname.split('/').filter((segment) => segment !== '');
}

function matchPattern(pattern: readonly string[], segments: readonly string[]): boolean {
  for (let index = 0; index < pattern.length; index++) {
    const part = pattern[index];
    if (part === undefined) return false;
    if (part.startsWith('*')) return true;
    const segment = segments[index];
    if (segment === undefined) return false;
    if (!part.startsWith(':') && part !== segment) return false;
  }
  return pattern.length === segments.length;
}

function toPointer(path: StandardSchemaV1.Issue['path']): string {
  if (path === undefined || path.length === 0) return '';
  return path
    .map((segment) => {
      const key = typeof segment === 'object' ? segment.key : segment;
      return '/' + String(key).replace(/~/g, '~0').replace(/\//g, '~1');
    })
    .join('');
}

function truncate(text: string): string {
  return text.length > 200 ? text.slice(0, 200) + '…' : text;
}

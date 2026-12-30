import { formRequest } from './forms.js';
import { buildRequest } from './request.js';
import { readResponse } from './response.js';
import type {
  CreateTestAppOptions,
  FormFields,
  InjectableApp,
  InjectBodyOptions,
  InjectOptions,
  InjectRequestOptions,
  InjectResponse,
  SubmitFormOptions,
  TestApp,
} from './types.js';

const DEFAULT_BASE_URL = 'http://test.local';

/** `url` without its trailing `/`: one scan from the end, linear in the length of `url`. */
function trimTrailingSlashes(url: string): string {
  let end = url.length;
  while (end > 0 && url.charCodeAt(end - 1) === 0x2f) end--;
  return url.slice(0, end);
}

/**
 * Wraps an app (anything with `fetch(Request)`, e.g. a `TupikApp`) for
 * in-process testing: each call builds a Web Standards `Request` and awaits
 * `app.fetch` directly — no socket, no `node:*`.
 *
 * `inject` resolves for every status; it rejects only if `app.fetch` throws.
 */
export function createTestApp<TApp extends InjectableApp>(
  app: TApp,
  options: CreateTestAppOptions = {},
): TestApp<TApp> {
  const baseUrl = trimTrailingSlashes(options.baseUrl ?? DEFAULT_BASE_URL);
  let closing: Promise<void> | undefined;

  async function inject<T = unknown>(injectOptions: InjectOptions): Promise<InjectResponse<T>> {
    const response = await app.fetch(buildRequest(baseUrl, injectOptions));
    return readResponse<T>(response);
  }

  function withBody<T>(method: string, path: string, body: unknown, rest: InjectBodyOptions | undefined) {
    return inject<T>({ ...rest, method, path, body });
  }

  return {
    app,
    baseUrl,
    inject,
    get: <T = unknown>(path: string, rest?: InjectRequestOptions) => inject<T>({ ...rest, method: 'GET', path }),
    post: <T = unknown>(path: string, body?: unknown, rest?: InjectBodyOptions) => withBody<T>('POST', path, body, rest),
    put: <T = unknown>(path: string, body?: unknown, rest?: InjectBodyOptions) => withBody<T>('PUT', path, body, rest),
    patch: <T = unknown>(path: string, body?: unknown, rest?: InjectBodyOptions) =>
      withBody<T>('PATCH', path, body, rest),
    delete: <T = unknown>(path: string, rest?: InjectRequestOptions) =>
      inject<T>({ ...rest, method: 'DELETE', path }),
    head: (path: string, rest?: InjectRequestOptions) => inject({ ...rest, method: 'HEAD', path }),
    submitForm: <T = unknown>(path: string, fields: FormFields | FormData | URLSearchParams = {}, rest: SubmitFormOptions = {}) =>
      inject<T>(formRequest(baseUrl, path, fields, rest)),
    close(): Promise<void> {
      closing ??= app.stop === undefined ? Promise.resolve() : app.stop();
      return closing;
    },
  };
}

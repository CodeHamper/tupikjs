export interface HttpErrorOptions {
  status?: number;
  code?: string;
  headers?: HeadersInit;
  details?: unknown;
}

/**
 * Expected HTTP failure. The app engine turns it into a JSON response without
 * consulting the `onError` hooks, because the status is intentional.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly headers: HeadersInit | undefined;
  readonly details: unknown;

  constructor(message: string, options: HttpErrorOptions = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = options.status ?? 500;
    this.code = options.code ?? 'HTTP_ERROR';
    this.headers = options.headers;
    this.details = options.details;
  }

  toResponse(): Response {
    const body: { code: string; message: string; details?: unknown } = {
      code: this.code,
      message: this.message,
    };
    if (this.details !== undefined) body.details = this.details;

    const headers = new Headers(this.headers);
    if (!headers.has('content-type')) {
      headers.set('content-type', 'application/json; charset=utf-8');
    }

    return new Response(JSON.stringify(body), { status: this.status, headers });
  }

  static notFound(message = 'Route not found'): HttpError {
    return new HttpError(message, { status: 404, code: 'NOT_FOUND' });
  }

  static badRequest(message = 'Bad Request', code = 'BAD_REQUEST'): HttpError {
    return new HttpError(message, { status: 400, code });
  }
}

export function isHttpError(value: unknown): value is HttpError {
  return value instanceof HttpError;
}

import { errorResponse } from './http.js';
import { lightStatus } from './light-response.js';

export interface HttpErrorOptions {
  /**
   * An integer from 200 to 599 that may carry a body (not 204, 205 or 304). Default 500.
   * Another value throws a `RangeError` here; the app engine then answers a logged 500.
   */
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
    const status = options.status ?? 500;
    if (!Number.isInteger(status) || !lightStatus(status)) {
      throw new RangeError('Invalid HttpError status: ' + status);
    }
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = options.code ?? 'HTTP_ERROR';
    this.headers = options.headers;
    this.details = options.details;
  }

  /** `{ code, message, details }`; with `problem`, an RFC 9457 body (`{ status, title, code, details }`). */
  toResponse(problem = false): Response {
    return errorResponse(problem, this.status, this.code, this.message, this.headers, this.details);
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

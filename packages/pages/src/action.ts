import { HttpError, schemaDataClasses } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';

/** Default limit of a form body: 1 MiB. */
export const DEFAULT_FORM_LIMIT = 1024 * 1024;

const FORM_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data'];

/**
 * Refuses a cross-site post (403). Browsers send `Sec-Fetch-Site` and `Origin` on form posts: a page on another site
 * cannot submit to yours with the visitor's cookies. A request with neither header did not come from a browser
 * form, so it carries no ambient credential to abuse. `origins` adds the public origins of the app, for when it runs
 * behind a proxy that changes the host or the scheme.
 */
export function assertSameOrigin(request: Request, origins: readonly string[] = []): void {
  const site = request.headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin' && site !== 'none') throw forbidden();
  const origin = request.headers.get('origin');
  if (origin === null) return;
  if (origin !== new URL(request.url).origin && !origins.includes(origin)) throw forbidden();
}

function forbidden(): HttpError {
  return new HttpError('Forbidden: the form was posted from another origin', { status: 403, code: 'CROSS_ORIGIN_FORM' });
}

/** Reads a urlencoded or multipart body, at most `limit` bytes (413 past it, 415 for another media type). */
export async function readForm(request: Request, limit: number): Promise<Record<string, unknown>> {
  const type = (request.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  if (!FORM_TYPES.includes(type)) {
    await request.body?.cancel();
    throw new HttpError('Unsupported Media Type: expected a form body', { status: 415, code: 'UNSUPPORTED_MEDIA_TYPE' });
  }
  const declared = request.headers.get('content-length');
  if (declared !== null && Number(declared) > limit) {
    await request.body?.cancel();
    throw tooLarge();
  }
  const bytes = await readLimited(request, limit);
  const form = await new Response(bytes, { headers: { 'content-type': request.headers.get('content-type') ?? type } }).formData();
  // A Map, not `{}`: a field named `constructor` or `__proto__` must not meet Object.prototype.
  const fields = new Map<string, unknown>();
  for (const [name, value] of form) {
    const previous = fields.get(name);
    if (previous === undefined) fields.set(name, value);
    else fields.set(name, Array.isArray(previous) ? [...(previous as unknown[]), value] : [previous, value]);
  }
  return Object.fromEntries(fields);
}

async function readLimited(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  if (request.body === null) return new Uint8Array();
  const reader = request.body.getReader();
  // Copied into one buffer that grows up to `limit`: keeping each chunk costs an object per transfer chunk.
  let out = new Uint8Array(0);
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw tooLarge();
    }
    if (size > out.length) {
      const grown = new Uint8Array(Math.min(limit, out.length * 2 + value.length));
      grown.set(out);
      out = grown;
    }
    out.set(value, size - value.length);
  }
  return out.subarray(0, size);
}

function tooLarge(): HttpError {
  return new HttpError('Payload Too Large', { status: 413, code: 'PAYLOAD_TOO_LARGE' });
}

/**
 * True when every caller the action `access` lets in may also see the page, so a rejected post can render the page
 * (and run its loader). Only provable cases count: the same rule, a public page, or an authenticated page with an
 * action that also requires a principal. Anything else answers the errors without rendering the page.
 */
export function actionCoversPageAccess(pageAccess: unknown, actionAccess: unknown): boolean {
  if (actionAccess === undefined || actionAccess === pageAccess || pageAccess === 'public') return true;
  if (pageAccess !== 'authenticated' || actionAccess === 'public') return false;
  return typeof actionAccess !== 'object' || actionAccess === null || (actionAccess as { auth?: unknown }).auth !== 'optional';
}

/** Validates the fields; the messages of a failure are grouped by the first path segment (`_form` without one). */
export async function validateForm(
  schema: StandardSchemaV1,
  fields: Record<string, unknown>,
): Promise<{ readonly value: unknown } | { readonly errors: Record<string, string[]> }> {
  const result = await schema['~standard'].validate(fields);
  if (result.issues === undefined) return { value: result.value };
  const errors: Record<string, string[]> = {};
  for (const issue of result.issues) {
    const first = issue.path?.[0];
    const key = first === undefined ? '_form' : String(typeof first === 'object' ? first.key : first);
    (errors[key] ??= []).push(issue.message);
  }
  return { errors };
}

/** The text fields to send back to the form, without the ones the input schema marks `secret`. */
export function echoValues(schema: StandardSchemaV1, fields: Record<string, unknown>): Record<string, string> {
  const secret = new Set((schemaDataClasses(schema).secret ?? []).map((path) => path.split('.')[0]));
  const values: Record<string, string> = {};
  for (const [name, value] of Object.entries(fields)) {
    if (!secret.has(name) && typeof value === 'string') values[name] = value;
  }
  return values;
}

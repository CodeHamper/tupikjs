import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { readRawBody } from './body.js';
import { concatBytes, fromBase64, fromHex, secretEqual, utf8 } from './crypto.js';
import { problem } from './headers.js';
import { optionalNumber } from './numeric-options.js';
import { createAttempts, newAttempt } from './store-attempts.js';
import type { StoreFailureOptions } from './store-attempts.js';
import type { TtlStore } from './ttl-store.js';

type WebhookContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;
/** Header name holding the delivery id, or a function reading it (from the verified body). */
type DeliveryId<TDeps extends Record<string, unknown>> = string | ((ctx: WebhookContext<TDeps>, body: string) => string | undefined);

interface WebhookCommon<TDeps extends Record<string, unknown>> extends StoreFailureOptions {
  /** Delivery id used for deduplication (needs `store`). */
  deliveryId?: DeliveryId<TDeps>;
  /**
   * Remembers delivery ids. While the first attempt runs, a repeat answers `503` with `Retry-After`; after a
   * success it answers `200 { duplicate: true }` without the handler; after a failure (a throw or a 4xx/5xx
   * answer) the id is released so the provider's retry runs the handler.
   */
  store?: TtlStore;
  /** How long a successful delivery id is remembered. Default 24 h. */
  dedupeTtlMs?: number;
  /**
   * How long an attempt that has not finished holds its id (a process that died mid-handler releases it after
   * this). Default 5 min; set it above the longest handler run, or a slow retry can run beside the first attempt.
   */
  pendingTtlMs?: number;
  /** Largest body read. Default 1 MiB; larger answers 413. */
  maxBytes?: number;
  /** Clock in epoch ms (timestamp window). Default `Date.now`. */
  now?: () => number;
}

export interface HmacWebhookOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> extends WebhookCommon<TDeps> {
  mode?: 'hmac';
  /** HMAC-SHA256 secret, or several during a rotation (any one may match). */
  secret: string | readonly string[];
  /** Header carrying the signature. */
  header: string;
  /** Signature encoding. Default `'hex'`. */
  encoding?: 'hex' | 'base64';
  /** Prefix stripped from the header value (`'sha256='`). */
  prefix?: string;
  /** `'stripe'` parses `t=<ts>,v1=<sig>` and signs `"<t>.<body>"`. Default `'plain'`. */
  format?: 'plain' | 'stripe';
  /** Header with the send time (Unix seconds); then `"<timestamp>.<body>"` is signed. */
  timestampHeader?: string;
  /** Accepted clock skew for the timestamp, in seconds. Default 300. */
  toleranceSec?: number;
}

export interface TokenWebhookOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> extends WebhookCommon<TDeps> {
  mode: 'token';
  /** Static token (or several during a rotation) the provider sends as is. */
  token: string | readonly string[];
  header: string;
}

export type WebhookPreset = 'github' | 'stripe' | 'asaas';

export interface PresetWebhookOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> extends WebhookCommon<TDeps> {
  preset: WebhookPreset;
  /** HMAC secret (`github`, `stripe`) or access token (`asaas`). */
  secret: string | readonly string[];
}

export type WebhookSignatureOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> =
  | HmacWebhookOptions<TDeps>
  | TokenWebhookOptions<TDeps>
  | PresetWebhookOptions<TDeps>;

/** Stored after a success. Any value that is not a pending attempt (including `1`, the old format) is done. */
const DONE = { state: 'done' } as const;
/** Seconds a provider should wait before the retry of a delivery that is still running. */
const RETRY_AFTER_SEC = '5';

function isPending(value: unknown): boolean {
  return typeof value === 'object' && value !== null && (value as { state?: unknown }).state === 'pending';
}

/** `id` of a JSON event body (Stripe `evt_…`, Asaas `evt_…`). */
function jsonEventId(_ctx: unknown, body: string): string | undefined {
  try {
    const parsed: unknown = JSON.parse(body);
    const id = typeof parsed === 'object' && parsed !== null ? (parsed as { id?: unknown }).id : undefined;
    return typeof id === 'string' && id !== '' ? id : undefined;
  } catch {
    return undefined;
  }
}

/** Provider defaults; options passed next to `preset` override them. */
const PRESETS = {
  github: { mode: 'hmac', header: 'x-hub-signature-256', prefix: 'sha256=', encoding: 'hex', deliveryId: 'x-github-delivery' },
  stripe: { mode: 'hmac', header: 'stripe-signature', format: 'stripe', encoding: 'hex', deliveryId: jsonEventId },
  asaas: { mode: 'token', header: 'asaas-access-token', deliveryId: jsonEventId },
} as const satisfies Record<WebhookPreset, { mode: 'hmac' | 'token'; header: string; deliveryId: DeliveryId<Record<string, unknown>> } & Record<string, unknown>>;

function resolvePreset<TDeps extends Record<string, unknown>>(
  options: WebhookSignatureOptions<TDeps>,
): HmacWebhookOptions<TDeps> | TokenWebhookOptions<TDeps> {
  if (!('preset' in options)) return options;
  const { preset, secret, ...rest } = options;
  if (!Object.hasOwn(PRESETS, preset)) throw new TypeError(`webhookSignature: unknown preset ${JSON.stringify(preset)}`);
  const base = PRESETS[preset];
  if (base.mode === 'token') return { ...base, ...rest, token: secret };
  return { ...base, ...rest, secret };
}

function secretList(value: string | readonly string[], label: string): readonly string[] {
  const list = typeof value === 'string' ? [value] : value;
  if (!Array.isArray(list) || list.length === 0 || list.some((item) => typeof item !== 'string' || item === '')) {
    throw new TypeError(`webhookSignature: ${label} must be a non-empty string or list of strings`);
  }
  return list;
}

interface Presented {
  readonly signatures: readonly string[];
  readonly timestamp: string | undefined;
}

/** Signatures and timestamp from the request, per format. */
function presentedSignature(
  headers: { get(name: string): string | null },
  options: Pick<HmacWebhookOptions, 'header' | 'format' | 'prefix' | 'timestampHeader'>,
): Presented | undefined {
  const value = headers.get(options.header);
  if (value === null) return undefined;
  if (options.format === 'stripe') {
    const pairs = value.split(',').map((part) => part.trim().split('='));
    const timestamp = pairs.find(([name]) => name === 't')?.[1];
    const signatures = pairs.filter(([name, sig]) => name === 'v1' && sig !== undefined).map(([, sig]) => sig ?? '');
    return timestamp === undefined || signatures.length === 0 ? undefined : { signatures, timestamp };
  }
  const prefix = options.prefix ?? '';
  if (!value.startsWith(prefix)) return undefined;
  const timestamp = options.timestampHeader === undefined ? undefined : (headers.get(options.timestampHeader) ?? '');
  return { signatures: [value.slice(prefix.length).trim()], timestamp };
}

function importKeys(secrets: readonly string[]): Promise<CryptoKey[]> {
  return Promise.all(
    secrets.map((secret) => crypto.subtle.importKey('raw', utf8(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])),
  );
}

/**
 * Verifies inbound webhooks before the handler runs:
 * - HMAC-SHA256 (hex or base64, optional `sha256=` prefix, Stripe's
 *   `t=…,v1=…`), checked with `crypto.subtle.verify` (constant time), any
 *   secret of a rotation list;
 * - a timestamp window (`toleranceSec`, default 5 min) against replays;
 * - static tokens (`mode: 'token'`, Asaas) compared in constant time;
 * - delivery deduplication by id with a `TtlStore`: a repeat while the first
 *   attempt runs answers `503` + `Retry-After` (providers retry on 5xx; a 4xx
 *   can end the delivery for good), a repeat after success answers
 *   `200 { duplicate: true }`, and a failed attempt (throw, 4xx or 5xx) releases
 *   the id so the retry is processed. If the store fails once the handler ran,
 *   the provider still gets the handler's answer and `onStoreError` the error.
 * Presets: `github`, `stripe`, `asaas`. The raw body is read from a clone:
 * the handler still reads `ctx.req`, and `getRawBody(ctx)` returns the bytes.
 * Failures answer `401 WEBHOOK_SIGNATURE_INVALID`.
 */
export function webhookSignature<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  input: WebhookSignatureOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  if (typeof input !== 'object' || input === null) throw new TypeError('webhookSignature: options is required');
  const options = resolvePreset(input);
  if (typeof options.header !== 'string' || options.header === '') throw new TypeError('webhookSignature: header is required');
  const maxBytes = optionalNumber('webhookSignature', 'maxBytes', options.maxBytes, 1_048_576);
  const dedupeTtlMs = optionalNumber('webhookSignature', 'dedupeTtlMs', options.dedupeTtlMs, 86_400_000);
  const pendingTtlMs = optionalNumber('webhookSignature', 'pendingTtlMs', options.pendingTtlMs, 300_000, 1);
  const toleranceSec = optionalNumber('webhookSignature', 'toleranceSec', 'toleranceSec' in options ? options.toleranceSec : undefined, 300);
  const now = options.now ?? Date.now;
  const { store, deliveryId } = options;
  const attempts = store === undefined ? undefined : createAttempts('webhookSignature', store, options);
  const invalid = (): Response => problem(401, 'WEBHOOK_SIGNATURE_INVALID', 'Webhook signature is invalid');

  let verify: (headers: { get(name: string): string | null }, body: Uint8Array<ArrayBuffer>) => Promise<boolean>;
  if (options.mode === 'token') {
    const tokens = secretList(options.token, 'token');
    const header = options.header;
    verify = async (headers) => {
      const given = headers.get(header) ?? '';
      const results = await Promise.all(tokens.map((token) => secretEqual(token, given)));
      return given !== '' && results.includes(true);
    };
  } else {
    const keys = importKeys(secretList(options.secret, 'secret'));
    const decode = options.encoding === 'base64' ? fromBase64 : fromHex;
    const toleranceMs = toleranceSec * 1000;
    const hmacOptions = options;
    verify = async (headers, body) => {
      const presented = presentedSignature(headers, hmacOptions);
      if (presented === undefined) return false;
      const { timestamp } = presented;
      if (timestamp !== undefined) {
        if (!/^\d{1,13}$/.test(timestamp)) return false;
        const sentMs = timestamp.length > 11 ? Number(timestamp) : Number(timestamp) * 1000;
        if (Math.abs(now() - sentMs) > toleranceMs) return false;
      }
      const signed = timestamp === undefined ? body : concatBytes(utf8(timestamp + '.'), body);
      for (const key of await keys) {
        for (const signature of presented.signatures) {
          const bytes = decode(signature);
          if (bytes !== undefined && bytes.length === 32 && (await crypto.subtle.verify('HMAC', key, bytes, signed))) return true;
        }
      }
      return false;
    };
  }

  return async (ctx, next) => {
    const body = await readRawBody(ctx, maxBytes);
    if (body === undefined) return problem(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
    if (!(await verify(ctx.req.headers, body))) return invalid();
    if (store === undefined || attempts === undefined || deliveryId === undefined) return next();

    const id =
      typeof deliveryId === 'string' ? (ctx.req.headers.get(deliveryId) ?? undefined) : deliveryId(ctx, new TextDecoder().decode(body));
    if (id === undefined || id === '') return next();
    const key = 'webhook:' + id;
    const pending = newAttempt();
    const claim = await attempts.claim(key, pending, pendingTtlMs, ctx.runtime);
    if (!claim.held) {
      const { current } = claim;
      if (current !== undefined && !isPending(current)) return Response.json({ duplicate: true });
      return problem(503, 'WEBHOOK_DELIVERY_IN_PROGRESS', 'The first attempt of this delivery is still running', [
        ['retry-after', RETRY_AFTER_SEC],
      ]);
    }
    let response: Response | void;
    try {
      response = await next();
    } catch (error) {
      await attempts.release(key, pending, ctx.runtime);
      throw error;
    }
    if (response !== undefined && response.status >= 400) {
      await attempts.release(key, pending, ctx.runtime);
      return response;
    }
    // Unconditional: the delivery was processed, even if a retry took the id over in the meantime.
    await attempts.complete(() => store.set(key, DONE, dedupeTtlMs, ctx.runtime));
    return response;
  };
}

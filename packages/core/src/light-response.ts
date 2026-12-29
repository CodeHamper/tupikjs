/**
 * Light responses: a cheap `Response` stand-in for the common "string body +
 * content type + status" case, built by `ctx.json`/`ctx.text`/`ctx.html` only
 * when the runtime driver opts in (its request carries
 * `ACCEPTS_LIGHT_RESPONSE`, e.g. `@tupik/node`'s `NodeRequest`).
 *
 * The object passes `instanceof Response` and mirrors the whole `Response`
 * surface: `status`/`ok` are answered from the light data, anything else
 * (headers, body, text(), clone()...) materializes a native `Response` once and
 * delegates to it. A driver reads `response[LIGHT_RESPONSE]` and, while it is
 * still defined (nothing materialized the response), writes the status, the
 * content type and the string body directly, skipping the native `Response`,
 * its `Headers` and its body stream. Both keys use `Symbol.for` so drivers can
 * test them without importing core.
 */

/** Set (value `true`) on a request whose driver understands light responses. */
export const ACCEPTS_LIGHT_RESPONSE: unique symbol = Symbol.for('tupik.acceptsLightResponse');

/** Key under which a light response exposes its data until it materializes. */
export const LIGHT_RESPONSE: unique symbol = Symbol.for('tupik.lightResponse');

export interface LightResponseData {
  readonly status: number;
  readonly body: string;
  readonly contentType: string;
}

/** True when `req` opted into light responses (see `ACCEPTS_LIGHT_RESPONSE`). */
export function acceptsLightResponse(req: object): boolean {
  return (req as { [ACCEPTS_LIGHT_RESPONSE]?: unknown })[ACCEPTS_LIGHT_RESPONSE] === true;
}

/**
 * Statuses a light response can carry: those `new Response(string, { status })`
 * accepts. 204/205/304 get an empty native response from the context helpers; the
 * others (101/103, out of range) take the native path so the constructor keeps
 * raising its usual error.
 */
export function lightStatus(status: number): boolean {
  return status >= 200 && status <= 599 && !nullBodyStatus(status);
}

/** 204, 205 and 304: `new Response(body, { status })` refuses any body for them. */
export function nullBodyStatus(status: number): boolean {
  return status === 204 || status === 205 || status === 304;
}

class LightResponse implements Response {
  /** Cleared once a native `Response` exists: from then on it is the source of truth. */
  [LIGHT_RESPONSE]: LightResponseData | undefined;
  readonly #data: LightResponseData;
  #native: Response | undefined = undefined;

  constructor(data: LightResponseData) {
    this.#data = data;
    this[LIGHT_RESPONSE] = data;
  }

  #real(): Response {
    let native = this.#native;
    if (native === undefined) {
      const data = this.#data;
      native = new Response(data.body, { status: data.status, headers: { 'content-type': data.contentType } });
      this.#native = native;
      this[LIGHT_RESPONSE] = undefined;
    }
    return native;
  }

  /** Immutable on `Response`, so it never needs the native object. */
  get status(): number {
    return this.#data.status;
  }

  get ok(): boolean {
    const status = this.status;
    return status >= 200 && status <= 299;
  }

  get headers(): Headers {
    return this.#real().headers;
  }

  get body(): ReadableStream<Uint8Array<ArrayBuffer>> | null {
    return this.#real().body;
  }

  get bodyUsed(): boolean {
    return this.#real().bodyUsed;
  }

  get statusText(): string {
    return this.#real().statusText;
  }

  get type(): ResponseType {
    return this.#real().type;
  }

  get url(): string {
    return this.#real().url;
  }

  get redirected(): boolean {
    return this.#real().redirected;
  }

  arrayBuffer(): Promise<ArrayBuffer> {
    return this.#real().arrayBuffer();
  }

  blob(): Promise<Blob> {
    return this.#real().blob();
  }

  bytes(): Promise<Uint8Array<ArrayBuffer>> {
    return this.#real().bytes();
  }

  formData(): Promise<FormData> {
    return this.#real().formData();
  }

  json(): Promise<unknown> {
    return this.#real().json();
  }

  text(): Promise<string> {
    return this.#real().text();
  }

  clone(): Response {
    return this.#real().clone();
  }
}

// `instanceof Response` (and inherited members such as `Symbol.toStringTag`)
// must hold for engine code, hooks and user code alike.
Object.setPrototypeOf(LightResponse.prototype, Response.prototype);

export function createLightResponse(data: LightResponseData): Response {
  return new LightResponse(data);
}

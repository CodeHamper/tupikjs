import type { IncomingHttpHeaders } from 'node:http';
import type { RequestLike } from '@tupik/core';

/** An abort signal, or a factory that creates it on first access. */
export type SignalSource = AbortSignal | (() => AbortSignal);

/**
 * Same registry key as `ACCEPTS_LIGHT_RESPONSE` in `@tupik/core`: requests
 * carrying it get light responses from `ctx.json`/`text`/`html`, which
 * `sendResponse` writes without a native `Response`.
 */
const ACCEPTS_LIGHT_RESPONSE = Symbol.for('tupik.acceptsLightResponse');

/** A one-chunk stream over a copy of `bytes`. */
function streamOf(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice());
      controller.close();
    },
  });
}

/** Same registry key as `BODY_HEADERS` in `@tupik/core`: tells the engine about the body without a stream or a `Headers`. */
const BODY_HEADERS = Symbol.for('tupik.bodyHeaders');

/**
 * A request body still in its driver. Most bodies are read whole, once, so the web stream (the expensive part of a small
 * `POST`) is only created for whoever asks for it.
 */
export interface BodySource {
  /** The body as a web stream. After a `read`, a stream in the state the body was left in. Called at most once. */
  open(): ReadableStream<Uint8Array>;
  /** The whole body without a stream; `null` (and no further reading) once it grows past `limit`. */
  read(limit: number): Promise<Uint8Array | null>;
}

const NO_BYTES = new Uint8Array(0);

/**
 * Bytes copied into one buffer that grows up to `limit`: keeping each chunk costs an object per transfer chunk, and
 * a chunk may be a small view that keeps a whole socket buffer alive.
 */
export class ByteCollector {
  #bytes = NO_BYTES;
  #total = 0;
  readonly #limit: number;

  constructor(limit: number) {
    this.#limit = limit;
  }

  /** False, without keeping the chunk, when it does not fit in `limit`. */
  add(chunk: Uint8Array): boolean {
    const start = this.#total;
    const total = start + chunk.length;
    if (total > this.#limit) return false;
    if (total > this.#bytes.length) {
      const grown = new Uint8Array(Math.min(this.#limit, this.#bytes.length * 2 + chunk.length));
      grown.set(this.#bytes);
      this.#bytes = grown;
    }
    this.#bytes.set(chunk, start);
    this.#total = total;
    return true;
  }

  bytes(): Uint8Array {
    // A body that came in one chunk fills its buffer: no view to create.
    return this.#total === this.#bytes.length ? this.#bytes : this.#bytes.subarray(0, this.#total);
  }
}

/** Same registry key as `READ_BODY_ONCE` in `@tupik/core`: the engine reads the body once, without a tee. */
const READ_BODY_ONCE = Symbol.for('tupik.readBodyOnce');

/**
 * Methods whose requests carry no body on the server, whatever their headers say (RFC 9110 §9.3). Shared by
 * `@tupik/node` and the uWS driver, so both drop the body of a GET, HEAD or OPTIONS the same way.
 */
export const BODYLESS_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Stateless (no `stream: true`), so one instance serves every request. */
const UTF8 = new TextDecoder();

/**
 * Path + query that the WHATWG URL parser serializes unchanged: only
 * characters outside every percent-encode set, no backslash, no `#`.
 */
const PLAIN_TARGET = /^\/[A-Za-z0-9\-._~!$&()*+,;=:@/%?]*$/;
/** Dot segments (`/.`, `/%2e`) are resolved by the parser. */
const DOT_SEGMENT = /\/(?:\.|%2e)/i;
/** Lowercase registered name (no IDNA `xn--`, no empty labels), port already stripped. */
const PLAIN_HOST = /^(?!.*(?:^|\.)xn--)[a-z0-9-]+(?:\.[a-z0-9-]+)*$/;
/** Last label that the parser would treat as an IPv4 number (decimal or hex). */
const NUMERIC_LABEL = /(?:^|\.)(?:[0-9]+|0x[0-9a-f]*)$/;
const DOTTED_QUAD = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])$/;
/**
 * Host values that could end the authority early (and so move the path, query
 * or userinfo): `/ ? # @ \`, whitespace, control characters, or empty.
 */
const UNSAFE_HOST = /^$|[/?#@\\\s\x00-\x1f\x7f]/;
const ABSOLUTE_FORM = /^https?:\/\//i;
/** Port the parser keeps verbatim (no leading zero; range checked separately). */
const PLAIN_PORT = /^[1-9][0-9]{0,4}$/;

function plainHost(host: string): boolean {
  let name = host;
  const colon = host.lastIndexOf(':');
  if (colon !== -1) {
    const port = host.slice(colon + 1);
    // The parser drops the scheme's default port and rejects ports above 65535.
    if (port === '80' || !PLAIN_PORT.test(port) || Number(port) > 65535) return false;
    name = host.slice(0, colon);
  }
  if (!PLAIN_HOST.test(name)) return DOTTED_QUAD.test(name);
  return !NUMERIC_LABEL.test(name) || DOTTED_QUAD.test(name);
}

/**
 * Hosts that passed `plainHost` (a server sees one or a few: its names, with
 * and without port), so the per-request check is one `Set` lookup. Bounded:
 * when full, the oldest entry (insertion order) makes room, so spoofed `Host`
 * values cannot grow it nor wipe the server's own names all at once.
 */
const knownHosts = new Set<string>(['localhost']);
const MAX_KNOWN_HOSTS = 64;

/** Most targets contain neither `.` nor `%`, so the dot-segment regex rarely runs. */
function hasDotSegment(target: string): boolean {
  return (target.includes('.') || target.includes('%')) && DOT_SEGMENT.test(target);
}

function isKnownHost(host: string): boolean {
  if (knownHosts.has(host)) return true;
  if (UNSAFE_HOST.test(host)) throw new TypeError('Invalid Host header');
  if (!plainHost(host)) return false;
  if (knownHosts.size >= MAX_KNOWN_HOSTS) {
    for (const oldest of knownHosts) {
      knownHosts.delete(oldest);
      break;
    }
  }
  knownHosts.add(host);
  return true;
}

/** @internal The cached hosts, oldest first (tests only; not exported by the package). */
export function cachedHosts(): readonly string[] {
  return [...knownHosts];
}

/**
 * Absolute request URL, serialized exactly as `new Request(url).url` would
 * (WHATWG URL parser). The common case (plain lowercase host, plain path) is a
 * concatenation; anything the parser would rewrite (dot segments, `:80`,
 * uppercase or IDN hosts, IPv6, characters it percent-encodes) goes through
 * `new URL`, which also throws for the inputs `Request` would reject.
 *
 * The path always comes from `target`: a `Host` that could end the authority
 * (`a/admin?`, `user@a`, empty...) throws a `TypeError` (the driver answers
 * 400), and so does a target that is neither origin-form (`/path`) nor
 * absolute-form (`http://x/path`, of which only path and query are kept).
 */
export function requestUrl(host: string, target: string): string {
  const plain = isKnownHost(host);
  if (target.charCodeAt(0) !== 47) {
    if (!ABSOLUTE_FORM.test(target)) throw new TypeError('Invalid request target');
    const absolute = new URL(target);
    return requestUrl(host, absolute.pathname + absolute.search);
  }
  const url = 'http://' + host + target;
  if (plain && PLAIN_TARGET.test(target) && !hasDotSegment(target)) return url;
  return new URL(url).href;
}

/** Copies Node's raw header record into a web `Headers` (repeated values appended). */
export function toHeaders(raw: IncomingHttpHeaders): Headers {
  const headers = new Headers();
  for (const key in raw) {
    const value = raw[key];
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else {
      headers.set(key, value);
    }
  }
  return headers;
}

/** Whole stream as bytes; `null` (stream cancelled) as soon as it grows past `limit`. */
async function readAll(stream: ReadableStream<Uint8Array>, limit = Infinity): Promise<Uint8Array | null> {
  const reader = stream.getReader();
  const collected = new ByteCollector(limit);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return collected.bytes();
      if (!collected.add(value)) {
        reader.cancel().catch(() => undefined);
        return null;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Lightweight request built straight from a Node `IncomingMessage`, handed to
 * apps that accept a `RequestLike` (Tupik apps) instead of an undici `Request`.
 *
 * It mirrors the `Request` members handlers use: `method`, `url`, `headers`
 * (a real `Headers`, built lazily on first access), `body` (the streamed,
 * byte-counted request body or `null`), `bodyUsed`, `signal` (created lazily
 * for bodyless requests), `text()`, `json()`, `arrayBuffer()`, `bytes()`,
 * `blob()`, `formData()` and `clone()`. `toRequest()` returns a native
 * `Request` for APIs that need the real class (e.g. passing it to `fetch`).
 */
export class NodeRequest implements RequestLike {
  readonly method: string;
  readonly url: string;
  #raw: IncomingHttpHeaders;
  #headers: Headers | undefined = undefined;
  #body: ReadableStream<Uint8Array> | null = null;
  /** The body while no stream was made of it (see `BodySource`). */
  #source: BodySource | undefined = undefined;
  /** The source gives its bytes once: a second read gets the state `open` reports. */
  #sourceRead = false;
  /** The body, once the engine read it (`READ_BODY_ONCE`): later reads are served from these bytes. */
  #bytes: Uint8Array | undefined = undefined;
  #used = false;
  #signal: SignalSource | undefined;

  constructor(
    method: string,
    url: string,
    rawHeaders: IncomingHttpHeaders,
    body: ReadableStream<Uint8Array> | BodySource | null,
    signal?: SignalSource,
  ) {
    this.method = method;
    this.url = url;
    this.#raw = rawHeaders;
    if (body !== null && 'open' in body) this.#source = body;
    else this.#body = body;
    this.#signal = signal;
  }

  /** Opts into light responses (see `ACCEPTS_LIGHT_RESPONSE`). */
  get [ACCEPTS_LIGHT_RESPONSE](): true {
    return true;
  }

  get headers(): Headers {
    let headers = this.#headers;
    if (headers === undefined) {
      headers = toHeaders(this.#raw);
      this.#headers = headers;
    }
    return headers;
  }

  get body(): ReadableStream<Uint8Array> | null {
    if (this.#body === null) {
      if (this.#bytes !== undefined) this.#body = streamOf(this.#bytes);
      else if (this.#source !== undefined) {
        this.#body = this.#source.open();
        this.#source = undefined;
      }
    }
    return this.#body;
  }

  /** Engine hook (`@tupik/core`): what `body` and `headers` would say about the body, while nobody read or changed them. */
  get [BODY_HEADERS](): IncomingHttpHeaders | null | undefined {
    if (this.#body === null && this.#source === undefined && this.#bytes === undefined) return null;
    return this.#headers === undefined ? this.#raw : undefined;
  }

  /**
   * Engine hook (`@tupik/core`): reads the body once, up to `limit` bytes (`null` above it), and keeps the bytes
   * so `text()`, `json()`, `body`, `clone()` and the rest still work afterwards, without teeing the stream.
   */
  async [READ_BODY_ONCE](limit: number): Promise<Uint8Array | null> {
    if (this.#used || this.#bytes !== undefined) throw new TypeError('Body has already been read');
    const bytes = await this.#read(limit);
    if (bytes === null) return null;
    this.#bytes = bytes;
    this.#body = null;
    this.#source = undefined;
    return bytes;
  }

  get bodyUsed(): boolean {
    return this.#used;
  }

  get signal(): AbortSignal {
    const source = this.#signal;
    if (source instanceof AbortSignal) return source;
    // No driver-provided signal (a hand-built request): one that never aborts.
    const signal = source === undefined ? new AbortController().signal : source();
    this.#signal = signal;
    return signal;
  }

  async text(): Promise<string> {
    return UTF8.decode(await this.#consume());
  }

  async json(): Promise<unknown> {
    return JSON.parse(await this.text()) as unknown;
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    return (await this.bytes()).buffer;
  }

  /** A fresh copy backed by its own `ArrayBuffer`, like `Request.bytes()`. */
  async bytes(): Promise<Uint8Array<ArrayBuffer>> {
    const bytes = await this.#consume();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return copy;
  }

  async blob(): Promise<Blob> {
    const type = this.#contentType();
    const bytes = await this.bytes();
    return new Blob([bytes], type === undefined ? {} : { type });
  }

  /** Multipart/urlencoded parsing is delegated to a native `Request` (rare path). */
  async formData(): Promise<FormData> {
    const bytes = await this.bytes();
    // GET and HEAD cannot carry a body, not even an empty one: a native Request rejects it.
    const bodyless = this.method === 'GET' || this.method === 'HEAD';
    return new Request(this.url, { method: this.method, headers: this.headers, ...(bodyless ? {} : { body: bytes }) }).formData();
  }

  /**
   * Same semantics as `Request.clone()`: the body is tee'd, this request keeps
   * one branch and the clone gets the other. Both share the abort signal.
   */
  clone(): NodeRequest {
    if (this.#used) throw new TypeError('Request.clone: Body has already been consumed.');
    let branch: ReadableStream<Uint8Array> | null = null;
    if (this.#bytes !== undefined && (this.#body === null || !this.#body.locked)) {
      branch = streamOf(this.#bytes);
    } else {
      const { body } = this;
      if (body !== null) [this.#body, branch] = body.tee();
    }
    const source = this.#signal;
    const signal: SignalSource | undefined =
      source === undefined || source instanceof AbortSignal ? source : () => this.signal;
    const copy = new NodeRequest(this.method, this.url, this.#raw, branch, signal);
    if (this.#headers !== undefined) copy.#headers = new Headers(this.#headers);
    return copy;
  }

  /** Native `Request` with the same method, url, headers, signal and (unread) body. */
  toRequest(): Request {
    // `duplex` is required by fetch for stream bodies but missing from the DOM lib.
    const init: RequestInit & { duplex?: 'half' } = { method: this.method, headers: this.headers, signal: this.signal };
    // Bodyless methods never carry one on the server (see `BODYLESS_METHODS`); a native Request rejects it.
    if (BODYLESS_METHODS.has(this.method)) return new Request(this.url, init);
    if (this.#bytes !== undefined) {
      if (this.#used) throw new TypeError('Request: Body has already been consumed.');
      init.body = this.#bytes.slice();
    } else {
      const { body } = this;
      if (body !== null) {
        if (this.#used) throw new TypeError('Request: Body has already been consumed.');
        init.body = body;
        init.duplex = 'half';
      }
    }
    return new Request(this.url, init);
  }

  #contentType(): string | undefined {
    return this.#raw['content-type'];
  }

  #consume(): Promise<Uint8Array> {
    if (this.#used || this.#body?.locked === true) return Promise.reject(new TypeError('Body is unusable: Body has already been read'));
    this.#used = true;
    if (this.#bytes !== undefined) return Promise.resolve(this.#bytes);
    // Without a limit it is never `null`.
    return this.#read(Infinity) as Promise<Uint8Array>;
  }

  /** The unread body: straight from the driver unless somebody asked for the stream. */
  #read(limit: number): Promise<Uint8Array | null> {
    if (this.#source !== undefined && !this.#sourceRead) {
      this.#sourceRead = true;
      return this.#source.read(limit);
    }
    const { body } = this;
    return body === null ? Promise.resolve(new Uint8Array(0)) : readAll(body, limit);
  }
}

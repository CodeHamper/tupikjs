import { sha256Hex, toHex, utf8 } from './crypto.js';
import { timeoutOf, trimSlash } from './names.js';
import type { AssetStore } from './types.js';

export interface S3Credentials {
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  /** For temporary credentials. */
  readonly sessionToken?: string;
}

export interface S3AssetStoreOptions {
  /** For example `https://s3.us-east-1.amazonaws.com`, `https://<account>.r2.cloudflarestorage.com` or your MinIO. */
  readonly endpoint: string;
  /** R2 uses `auto`. */
  readonly region: string;
  readonly bucket: string;
  /** Or a function, for credentials that expire. It is called for each request. */
  readonly credentials: S3Credentials | (() => S3Credentials | Promise<S3Credentials>);
  /** Goes before every key, for example `updates/`. */
  readonly folder?: string;
  /** Time the storage has to answer each request, the upload of the file included. Default 60000 ms. */
  readonly timeoutMs?: number;
  readonly fetch?: typeof globalThis.fetch;
  readonly now?: () => number;
}

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

async function hmac(key: Uint8Array<ArrayBuffer>, text: string): Promise<Uint8Array<ArrayBuffer>> {
  const imported = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', imported, utf8(text)));
}

/**
 * `AssetStore` on any storage with the S3 API, over `fetch` and WebCrypto. The credential needs to read, write, delete and
 * list: without the permission to list, S3 answers 403 instead of 404 for a file that is not there.
 */
export function createS3AssetStore(options: S3AssetStoreOptions): AssetStore {
  const { region, bucket, folder = '' } = options;
  const endpoint = trimSlash(options.endpoint);
  const now = options.now ?? Date.now;
  const timeoutMs = timeoutOf('createS3AssetStore', options.timeoutMs, 60_000);
  const send: typeof globalThis.fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  // The path is signed as it is written, so nothing in it may need an escape. The keys of the server never do.
  if (!/^[A-Za-z0-9.-]+$/.test(bucket) || !/^[A-Za-z0-9/_.-]*$/.test(folder)) throw new TypeError('createS3AssetStore: bucket and folder take letters, digits, ".", "-", and "_" and "/" in the folder');

  /** One request signed with AWS Signature Version 4. */
  async function request(method: string, key: string, body?: Uint8Array<ArrayBuffer>, sha256 = EMPTY_SHA256): Promise<Response> {
    const credentials = typeof options.credentials === 'function' ? await options.credentials() : options.credentials;
    const url = new URL(`${endpoint}/${bucket}/${folder}${key}`);
    const time = new Date(now()).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const date = time.slice(0, 8);
    const scope = `${date}/${region}/s3/aws4_request`;
    const headers: Record<string, string> = {
      host: url.host,
      'x-amz-content-sha256': sha256,
      'x-amz-date': time,
      ...(credentials.sessionToken === undefined ? {} : { 'x-amz-security-token': credentials.sessionToken }),
    };
    const names = Object.keys(headers).join(';'); // written above in alphabetical order, as the signature needs
    const canonical = [method, url.pathname, '', ...Object.entries(headers).map(([name, value]) => `${name}:${value}`), '', names, sha256].join('\n');
    let signingKey = utf8(`AWS4${credentials.secretAccessKey}`);
    for (const part of [date, region, 's3', 'aws4_request']) signingKey = await hmac(signingKey, part);
    const signature = toHex(await hmac(signingKey, ['AWS4-HMAC-SHA256', time, scope, await sha256Hex(canonical)].join('\n')));
    headers['accept-encoding'] = 'identity'; // the size has to be the one of the file
    // `fetch` writes this one itself, from the address.
    delete headers['host'];
    headers['authorization'] = `AWS4-HMAC-SHA256 Credential=${credentials.accessKeyId}/${scope}, SignedHeaders=${names}, Signature=${signature}`;
    // Until the answer starts, and not for its body: that one goes to a phone, at the pace of its connection.
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(new Error(`The storage did not answer ${method} in ${timeoutMs} ms`)), timeoutMs);
    try {
      return await send(url, { method, headers, signal: timeout.signal, ...(body === undefined ? {} : { body }) });
    } finally {
      clearTimeout(timer);
    }
  }

  /** The answer, or `undefined` for a file that is not there. */
  async function expectFile(method: string, key: string): Promise<Response | undefined> {
    const response = await request(method, key);
    if (response.ok) return response;
    await response.body?.cancel();
    if (response.status === 404) return undefined;
    throw new Error(`The storage answered ${response.status} to ${method}`);
  }

  function sizeOf(response: Response): number {
    const length = response.headers.get('content-length');
    if (length === null) throw new Error('The storage sent no content-length');
    return Number(length);
  }

  return {
    async put(key, bytes, { sha256 }) {
      const response = await request('PUT', key, bytes, sha256);
      await response.body?.cancel();
      if (!response.ok) throw new Error(`The storage answered ${response.status} to PUT`);
    },
    async get(key) {
      const response = await expectFile('GET', key);
      return response === undefined ? undefined : { size: sizeOf(response), body: response.body ?? new Uint8Array(0) };
    },
    async head(key) {
      const response = await expectFile('HEAD', key);
      return response === undefined ? undefined : { size: sizeOf(response) };
    },
    async delete(key) {
      await expectFile('DELETE', key);
    },
  };
}

import type { AssetStore } from './types.js';

/** The part of an R2 binding the store uses. */
export interface R2BucketLike {
  put(key: string, value: Uint8Array<ArrayBuffer>, options?: { sha256?: string }): Promise<unknown>;
  get(key: string): Promise<{ readonly size: number; readonly body: ReadableStream<Uint8Array> } | null>;
  head(key: string): Promise<{ readonly size: number } | null>;
  delete(key: string): Promise<void>;
}

/** `AssetStore` on the binding of a Cloudflare R2 bucket. `folder` goes before every key. */
export function createR2AssetStore(bucket: R2BucketLike, { folder = '' }: { readonly folder?: string } = {}): AssetStore {
  return {
    async put(key, bytes, { sha256 }) {
      await bucket.put(folder + key, bytes, { sha256 });
    },
    async get(key) {
      const object = await bucket.get(folder + key);
      return object === null ? undefined : { size: object.size, body: object.body };
    },
    async head(key) {
      const object = await bucket.head(folder + key);
      return object === null ? undefined : { size: object.size };
    },
    delete: (key) => bucket.delete(folder + key),
  };
}

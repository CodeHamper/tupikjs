// Cloudflare Workers entry: Wrangler bundles `.wasm` imports as a compiled
// `WebAssembly.Module` (Workers cannot compile wasm from bytes at runtime).
// `initPassword` registers the instance synchronously; the first hash awaits it.
import wasm from './wasm/argon2.wasm';
import { initPassword } from './dist/index.mjs';

initPassword(wasm).catch((error) => console.error('@tupik/password: wasm init failed', error));

export * from './dist/index.mjs';

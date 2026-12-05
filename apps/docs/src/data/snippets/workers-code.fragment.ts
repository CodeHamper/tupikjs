// «Cloudflare Workers: this entry imports the .wasm and initializes it|Cloudflare Workers: esta entrada importa o .wasm e o inicializa»
import { hashPassword, verifyPassword } from '@tupik/password/workers';

// «manual form|forma manual»
import wasm from '@tupik/password/argon2.wasm';
import { initPassword } from '@tupik/password';
await initPassword(wasm);

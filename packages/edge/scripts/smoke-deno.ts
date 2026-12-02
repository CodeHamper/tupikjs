/**
 * Real Deno smoke test (not part of the Vitest/CI suite, which runs on Node).
 * Uses the official `deno` npm package, so no binary is downloaded by a script:
 *
 *   pnpm --filter @tupik/core --filter @tupik/edge build
 *   npx -y deno@2.9.6 run --allow-net=127.0.0.1 --allow-env --allow-read packages/edge/scripts/smoke-deno.ts
 *
 * Serves a Tupik app with `Deno.serve(toEdgeHandler(app))` from the built
 * `dist` of `@tupik/edge` and `@tupik/core` (what npm publishes), checks the
 * answers with `fetch`, prints `SMOKE OK` and stops. Exit code 1 on failure.
 */
import { createApp, createModule } from '@tupik/core';
import { toEdgeHandler } from '../dist/index.mjs';

declare const Deno: {
  version: { deno: string };
  env: { get(name: string): string | undefined };
  serve(
    options: { port: number; hostname: string; onListen?: () => void },
    handler: (request: Request) => Response | Promise<Response>,
  ): { finished: Promise<void>; shutdown(): Promise<void> };
  exit(code: number): never;
};

interface User {
  id: string;
}

/** Hand-written Standard Schema v1: `{ text: string }` with 1..100 chars, no validator library needed. */
const NoteBody = {
  '~standard': {
    version: 1 as const,
    vendor: 'smoke',
    validate: (value: unknown) => {
      const text = typeof value === 'object' && value !== null ? (value as { text?: unknown }).text : undefined;
      return typeof text === 'string' && text.length > 0 && text.length <= 100
        ? { value: { text } }
        : { issues: [{ message: 'text must be a string of 1 to 100 characters', path: ['text'] }] };
    },
  },
};

const notes = createModule('/notes', { access: 'authenticated' })
  .get('/', { handler: (ctx) => ({ owner: (ctx.principal as User).id }) })
  .post('/', { schema: { body: NoteBody }, handler: (ctx) => ctx.status(201).json({ by: (ctx.principal as User).id, text: ctx.body.text }) });

const app = createApp({
  authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'Bearer smoke' ? { id: 'deno-user' } : null),
})
  .register(
    createModule()
      .access('public')
      .get('/health', { handler: () => ({ ok: true, runtime: 'deno', version: Deno.version.deno }) })
      // `Deno.serve` passes its `ServeHandlerInfo` where Workers pass `env`.
      .get('/runtime', { handler: (ctx) => ({ hasRemoteAddr: typeof (ctx.runtime.env as { remoteAddr?: unknown } | undefined)?.remoteAddr === 'object' }) }),
  )
  .register(notes);

const port = Number(Deno.env.get('SMOKE_PORT') ?? '38788');
const base = 'http://127.0.0.1:' + port;
const server = Deno.serve({ port, hostname: '127.0.0.1', onListen: () => undefined }, toEdgeHandler(app));

const auth = { authorization: 'Bearer smoke' };
const json = { ...auth, 'content-type': 'application/json' };
const checks: Array<[string, Promise<Response>, number, (body: string) => boolean]> = [
  ['GET /health (public)', fetch(base + '/health'), 200, (body) => body.includes('"runtime":"deno"')],
  ['GET /runtime (ServeHandlerInfo as env)', fetch(base + '/runtime'), 200, (body) => body === '{"hasRemoteAddr":true}'],
  ['GET /notes without token', fetch(base + '/notes'), 401, (body) => body.includes('UNAUTHORIZED')],
  ['GET /notes with token', fetch(base + '/notes', { headers: auth }), 200, (body) => body === '{"owner":"deno-user"}'],
  ['GET /missing', fetch(base + '/missing'), 404, () => true],
  ['DELETE /health', fetch(base + '/health', { method: 'DELETE' }), 405, () => true],
  [
    'POST /notes valid body',
    fetch(base + '/notes', { method: 'POST', headers: json, body: JSON.stringify({ text: 'hi from deno' }) }),
    201,
    (body) => body === '{"by":"deno-user","text":"hi from deno"}',
  ],
  ['POST /notes invalid body', fetch(base + '/notes', { method: 'POST', headers: json, body: JSON.stringify({ text: '' }) }), 400, (body) => body.includes('/body/text')],
  ['POST /notes malformed JSON', fetch(base + '/notes', { method: 'POST', headers: json, body: '{"text":' }), 400, () => true],
];

let failed = false;
for (const [name, pending, status, expectBody] of checks) {
  const response = await pending;
  const body = await response.text();
  const ok = response.status === status && expectBody(body);
  if (!ok) failed = true;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + ' -> ' + response.status + ' ' + body.slice(0, 120));
}

await server.shutdown();
if (failed) {
  console.error('SMOKE FAILED on Deno ' + Deno.version.deno);
  Deno.exit(1);
}
console.log('SMOKE OK on Deno ' + Deno.version.deno);

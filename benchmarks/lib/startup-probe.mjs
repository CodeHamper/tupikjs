// One cold start of `@tupik/core`, run by startup.ci.mjs in a fresh Node process. Prints one JSON line:
// `{"importMs":…,"coldStartMs":…}`, where `importMs` is `await import('@tupik/core')` and `coldStartMs` is the import
// plus `createApp` with one GET route and the first `app.fetch`, up to the read body.
//
// The Web globals (`Request`, `Response`, `Headers`) are touched before the clock starts: Node loads its fetch
// implementation on their first use, which is a cost of the runtime, not of the core, and varies more than the core.
import { performance } from 'node:perf_hooks';

new Headers();
new Response('');
const request = new Request('http://localhost/');

const start = performance.now();
const core = await import('@tupik/core');
const imported = performance.now();
const app = core.createApp().register(core.createModule('/').get('/', { access: 'public', handler: () => ({ ok: true }) }));
const response = await app.fetch(request);
const body = await response.text();
const done = performance.now();

if (response.status !== 200 || body !== '{"ok":true}') {
  console.error(`unexpected response: ${response.status} ${body.slice(0, 200)}`);
  process.exit(1);
}
console.log(JSON.stringify({ importMs: imported - start, coldStartMs: done - start }));

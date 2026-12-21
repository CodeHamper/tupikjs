# @tupik/infra

Universal production building blocks for **Tupik**: pluggable key/value storage with TTL, a structured
JSON logger and duck-typed OpenTelemetry tracing. Zero dependencies and no `node:*` imports, so it runs on any runtime.

Documentation: [tupik.org/docs/infra](https://tupik.org/docs/infra/)

## Install

```bash
npm install @tupik/infra
```

## Usage

```ts
import { createLogger, createMemoryStorage, createRuntimeTracer, namespaced } from '@tupik/infra';

const storage = createMemoryStorage();
const sessions = namespaced(storage, 'session'); // keys stored as 'session:<key>'
await sessions.set('abc', { user: 1 }, { ttlMs: 60_000 });
console.log(await sessions.get('abc')); // { user: 1 }

const log = createLogger({ level: 'info', base: { service: 'api' }, redact: ['password'] });
log.child({ requestId: 'r1' }).info('login', { password: 'secret' });
// {"level":"info","time":...,"msg":"login","service":"api","requestId":"r1","password":"[redacted]"}

// Without `tracer` every span is a no-op; pass `trace.getTracer('api')` from @opentelemetry/api to record spans.
const tracer = createRuntimeTracer();
const value = await tracer.span('compute', (span) => {
  span.setAttribute('items', 3);
  return 42;
});
console.log(tracer.enabled, value); // false 42
```

## Key API

| Export | Purpose |
| --- | --- |
| `createMemoryStorage({ now? })` | In-memory `Storage` (`get`/`set` with `ttlMs`/`delete`/`clear`/`keys`); writes also sweep expired entries |
| `namespaced(storage, prefix)` | View over any `Storage` that stores keys as `prefix:key` |
| `createLogger({ level?, base?, sink?, redact?, maskIp?, errorDetail?, now? })` | JSON-lines logger with `child(bindings)`; redacts `DEFAULT_REDACT_KEYS` at any depth and masks IPs by default. Words `pwd`, `pin`, `cvv` and `otp` redact a key when they are a whole word of it (`userPin`, `otp_code`); `shipping` or `pinned` stay. The password of a `scheme://user:password@host` URL is replaced by `[redacted]` in every string and message. Keys match ignoring case, `-` and `_`, by the last segment of a dotted key (`api_key` also hides `apiKey`; `headers.cookie` is matched as `cookie`), and any key containing `authorization`, `token`, `secret`, `signature`, `passw`, `session`, `apikey`, `cookie`, `csrf` or `xsrf` is redacted too |
| `maskIp(value)`, `DEFAULT_REDACT_KEYS`, `IP_LOG_KEYS` | IP masking (IPv4 /24, IPv6 /48), the default redaction list and the IP keys (an array under an IP key is masked per item, any other non-string value becomes `'[redacted]'`) |
| `createRedactor({ redact?, maskIp?, errorDetail? })` | The logger's deep redaction as a function (single source, also inlined by `@tupik/middleware`) |
| `createRuntimeTracer({ tracer?, attributes?, errorDetail? })` | `span(name, fn, { attributes, kind, links, context }?)` over any OTel-compatible tracer; `errorDetail: 'name'` keeps only `error.type` |
| `parseTraceparent(header)`, `formatTraceparent(spanContext)` | W3C Trace Context `traceparent` in and out |
| `createAttributeRedactor({ redact?, maskIp?, sensitive? })` | Flat OTel attributes after `createRedactor`, with sensitive field paths (e.g. a route's `pii`/`health`/`secret`) as `'[redacted]'` |

## License

MIT

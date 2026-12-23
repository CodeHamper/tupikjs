export const install = `pnpm add @tupik/infra`;

export const storageCode = `import { createMemoryStorage, namespaced } from '@tupik/infra';

const storage = createMemoryStorage();
const sessions = namespaced(storage, 'sessions'); // «keys become "sessions:<key>"|as chaves viram "sessions:<key>"»

await sessions.set('abc', { userId: 1 }, { ttlMs: 60_000 });
await sessions.get<{ userId: number }>('abc'); // «{ userId: 1 } for 60 s, then undefined|{ userId: 1 } por 60 s, depois undefined»
await sessions.delete('abc');                  // true
await sessions.clear();                        // «only "sessions:*"|só "sessions:*"»`;

export const ttlCode = `let now = 0;
const cache = createMemoryStorage({ now: () => now }); // «injected clock, no timers|relógio injetado, sem timers»

await cache.set('token', 't1', { ttlMs: 100 });
now = 99;  await cache.get('token'); // 't1'
now = 100; await cache.get('token'); // «undefined, and the entry is dropped|undefined, e a entrada é removida»`;

export const customStorage = `import type { Storage } from '@tupik/infra';

// «The package ships only the memory store. Another backend is yours to write: four methods.|O pacote traz só o storage em memória. Outro backend você mesmo escreve: quatro métodos.»
export function kvStorage(kv: KVNamespace): Storage {
  return {
    get: async (key) => (await kv.get(key, 'json')) ?? undefined,
    set: async (key, value, options) =>
      kv.put(key, JSON.stringify(value), options?.ttlMs ? { expirationTtl: Math.ceil(options.ttlMs / 1000) } : {}),
    delete: async (key) => (await kv.delete(key), true),
    clear: async () => { throw new Error('not supported'); },
  };
}`;

export const loggerCode = `import { createLogger } from '@tupik/infra';

const log = createLogger({
  level: 'info',
  base: { service: 'api' },
  redact: ['password', 'authorization'],
});

const requestLog = log.child({ requestId: 'r-42' });
requestLog.debug('cache miss');                           // «below the threshold: not written|abaixo do limiar: não escreve»
requestLog.info('login', { user: 'ana', password: 'x' });
// {"level":"info","time":1764547200000,"msg":"login","service":"api","requestId":"r-42","user":"ana","password":"[redacted]"}`;

export const tracingCode = `import { trace } from '@opentelemetry/api';
import { createRuntimeTracer } from '@tupik/infra';

const tracing = createRuntimeTracer({
  tracer: trace.getTracer('api'), // «optional: without it every span is a no-op|opcional: sem ele todo span é no-op»
  attributes: { 'service.name': 'api' },
});

const user = await tracing.span('db.find-user', async (span) => {
  span.setAttribute('db.table', 'users');
  return db.users.find(1); // «throws? exception recorded, span ended, same error rethrown|lançou? exceção registrada, span encerrado, mesmo erro relançado»
});`;

export const together = `import { createApp, createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';
import { createLogger, createMemoryStorage, createRuntimeTracer, namespaced } from '@tupik/infra';

const log = createLogger({ base: { service: 'users' } });
const tracing = createRuntimeTracer();
const cache = namespaced(createMemoryStorage(), 'users');

const users = createModule('/users').get('/:id', {
  access: 'public',
  schema: { params: s.object({ id: s.string() }) }, // «typed id|id tipado»
  handler: (ctx) =>
    tracing.span('users.get', async () => {
      const hit = await cache.get<{ id: string }>(ctx.params.id);
      if (hit !== undefined) return hit;
      const user = { id: ctx.params.id };
      await cache.set(ctx.params.id, user, { ttlMs: 30_000 });
      log.info('user loaded', { id: ctx.params.id });
      return user;
    }),
});

export const app = createApp().register(users);`;

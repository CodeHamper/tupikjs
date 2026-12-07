export const http = `import { createClient } from '@tupik/client';

const client = createClient({
  baseUrl: 'https://api.example.dev',
  headers: () => ({ authorization: 'Bearer ' + token }),
  credentials: 'include',
  timeout: 10_000,
});

const result = await client.get<{ id: string }>('/users/:id', {
  params: { id: '42' },
  query: { expand: true, tag: ['a', 'b'] }, // «?expand=true&tag=a&tag=b|?expand=true&tag=a&tag=b»
  signal: controller.signal,
  retry: { attempts: 2 }, // «idempotent methods only; honours Retry-After|só métodos idempotentes; respeita Retry-After»
});

if (result.ok) console.log(result.data.id);
else if (result.kind === 'problem') console.error(result.error.title, result.error.detail); // «RFC 9457|RFC 9457»
else if (result.kind === 'http') console.error(result.response.status, result.error);
else console.error(result.kind, result.error); // «'network' | 'timeout' | 'abort'|'network' | 'timeout' | 'abort'»`;

export const sse = `import { connectSse, streamSse } from '@tupik/client';

const response = await fetch('https://api.example.dev/events');
if (response.body) {
  // «retry: or id: with no data dispatches no event, but still arrives here|retry: ou id: sem data não gera evento, mas chega aqui»
  const onControl = (control: { id?: string; retry?: number }) => console.log(control.retry, control.id);
  for await (const event of streamSse(response.body, { onControl })) {
    console.log(event.event, event.data, event.id);
  }
}

// «reconnects with Last-Event-ID and the server retry: delay, with or without data|reconecta com Last-Event-ID e o retry: do servidor, com ou sem data»
for await (const event of connectSse('https://api.example.dev/events', { reconnect: true, signal })) {
  console.log(event.data);
}`;

export const ws = `import { createWebSocket } from '@tupik/client';

const socket = createWebSocket('wss://api.example.dev/live', { protocols: 'tupik' });

// «reopens after an unexpected close (backoff); listeners survive|reabre após um close inesperado (backoff); os listeners continuam»
const live = createWebSocket('wss://api.example.dev/live', { reconnect: { maxAttempts: 10 } });
live.addEventListener('message', (event) => console.log(event));`;

export const proxy = `import { createClient, createRpcProxy, type ClientResult, type RequestOptions } from '@tupik/client';

type Call = ((args?: RequestOptions) => Promise<ClientResult<unknown>>) & {
  withMethod(method: 'GET'): Call;
};
interface Rpc {
  users: { create: Call; list: Call };
}

// «createRpcProxy returns unknown: describe the expected shape with an interface.|createRpcProxy devolve unknown: descreva a forma esperada com uma interface.»
const rpc = createRpcProxy(createClient({ baseUrl: 'https://api.example.dev' })) as Rpc;

await rpc.users.create({ body: { name: 'Tupi' } }); // POST /users/create
await rpc.users.list.withMethod('GET')(); // GET /users/list`;

export const typed = `import { createTypedClient } from '@tupik/client';
import type { app } from './server';

const api = createTypedClient<typeof app>({ baseUrl: 'https://api.example.dev' });
// «paths, params and body inferred from the routes registered in the app|caminhos, params e body inferidos das rotas registradas no app»

const result = await api.get('/posts/:id', { params: { id: '7' } });
if (result.ok) console.log(result.data.title);
else if (result.kind === 'problem') {
  // «the route's declared errors plus the access codes|os erros declarados da rota mais os códigos de acesso»
  console.log(result.error.code); // 'POST_LOCKED' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | undefined
}`;

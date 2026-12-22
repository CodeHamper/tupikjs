import { createTypedClient } from '@tupik/client';
import { app } from './app';
import type { Api } from './app';

// With a URL, the client calls the API of `pnpm api` over the network. Without one, it calls the same app in this process,
// so the demo opens with nothing else running. A product would import only the type.
const url = process.env.EXPO_PUBLIC_API_URL;

export const api = createTypedClient<Api>({
  baseUrl: url ?? 'http://localhost',
  fetch: url === undefined ? async (input, init) => app.fetch(new Request(input, init)) : (input, init) => fetch(input, init),
});

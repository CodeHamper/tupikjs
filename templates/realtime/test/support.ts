import { createRealtimeApp } from '../src/app.js';

/** Fast reconnects for the tests. */
export function realtime() {
  return createRealtimeApp({ retryMs: 10 });
}

export const BEARERS = { ana: 'Bearer demo-ana', bia: 'Bearer demo-bia' } as const;

import { describe, expect, it, vi } from 'vitest';
import { createWebSocket } from '../ws.js';

describe('@tupik/client — WebSocket (CLNT-02)', () => {
  it('constructs with injected WebSocket and forwards url + protocols', () => {
    const instance = { send: vi.fn(), close: vi.fn(), readyState: 0 };
    const WS = vi.fn(function (this: unknown) { return instance; }) as unknown as { new (url: string, protocols?: string | string[]): typeof instance };
    const socket = createWebSocket('ws://x/socket', { protocols: ['tupik'], WebSocket: WS });
    expect(WS).toHaveBeenCalledWith('ws://x/socket', ['tupik']);
    expect(socket).toBe(instance);
  });
});

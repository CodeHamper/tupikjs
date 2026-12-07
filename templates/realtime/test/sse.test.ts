import { connectSse } from '@tupik/client';
import { createTestApp } from '@tupik/testing';
import { describe, expect, it } from 'vitest';
import { BEARERS, realtime } from './support.js';

describe('Server-Sent Events', () => {
  it('resumes from Last-Event-ID after the server drops the stream', async () => {
    const { app, hub } = realtime();
    hub.publish('bia', 'before you connected');
    const abort = new AbortController();
    const events = connectSse('http://chat.local/events', {
      fetch: (input, init) => app.fetch(new Request(input, init)),
      headers: { authorization: BEARERS.ana },
      lastEventId: '1',
      // The server's `retry: 10` frame (no data) sets the reconnect delay.
      reconnect: true,
      signal: abort.signal,
    });

    const posts = createTestApp(app);
    await posts.post('/messages', { text: 'first' }, { headers: { authorization: BEARERS.bia } });
    expect((await events.next()).value).toMatchObject({ id: '2', data: JSON.stringify({ id: 2, from: 'bia', text: 'first' }) });

    hub.disconnectAll();
    hub.publish('bia', 'sent while you were away');
    // The client reconnects with Last-Event-ID: 2 and gets the missed event from the backlog.
    expect((await events.next()).value).toMatchObject({ id: '3' });
    abort.abort();
  });

  it('refuses an anonymous stream', async () => {
    const { app } = realtime();
    const events = connectSse('http://chat.local/events', { fetch: (input, init) => app.fetch(new Request(input, init)) });
    await expect(events.next()).rejects.toThrow('401');
  });
});

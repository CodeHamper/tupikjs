import { once } from 'node:events';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { streamSse } from '../sse.js';
import type { SseEvent } from '../sse.js';

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Raw SSE chunks written one by one with short pauses (no mocks, real socket). */
const CHUNKS = [
  ': keep-alive comment\n\n',
  'retry: 1500\nevent: greeting\nid: 1\ndata: hello\n\n',
  'data: line one\ndata: line two\n',
  '\n',
  'event: tick\r\nid: 2\r\ndata: {"n":2}\r\n\r\n',
  'data: split-',
  'across-chunks\n\n',
  'data: trailing without blank line',
];

async function startSseServer(): Promise<{ server: Server; url: string }> {
  const server = createServer((req, res) => {
    if (req.url !== '/events') {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
    });
    res.flushHeaders();
    void (async () => {
      for (const chunk of CHUNKS) {
        await delay(10);
        if (res.destroyed) return;
        res.write(chunk);
      }
      await delay(10);
      res.end();
    })();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  return { server, url: 'http://127.0.0.1:' + port + '/events' };
}

function closeServer(server: Server): Promise<void> {
  server.closeAllConnections();
  return new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}

describe('@tupik/client — SSE over a real node:http server', () => {
  it('streams event/data/id/retry, multi-line data and comments in order', async () => {
    const { server, url } = await startSseServer();
    try {
      const response = await fetch(url, { headers: { accept: 'text/event-stream' } });
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('text/event-stream');
      const body = response.body;
      if (body === null) throw new Error('missing SSE body');

      const events: SseEvent[] = [];
      for await (const event of streamSse(body)) events.push(event);

      expect(events).toEqual([
        { event: 'greeting', data: 'hello', id: '1', retry: 1500 },
        // id and retry persist on the events after them (WHATWG last event ID and reconnection time).
        { event: 'message', data: 'line one\nline two', id: '1', retry: 1500 },
        { event: 'tick', data: '{"n":2}', id: '2', retry: 1500 },
        { event: 'message', data: 'split-across-chunks', id: '2', retry: 1500 },
        // The unterminated trailing event is discarded (WHATWG SSE: no blank line, no dispatch).
      ]);
    } finally {
      await closeServer(server);
    }
  });

  it('lets the consumer stop early and releases the stream', async () => {
    const { server, url } = await startSseServer();
    try {
      const response = await fetch(url);
      const body = response.body;
      if (body === null) throw new Error('missing SSE body');
      const iterator = streamSse(body);
      const first = await iterator.next();
      expect(first.value).toEqual({ event: 'greeting', data: 'hello', id: '1', retry: 1500 });
      await iterator.return(undefined);
      expect(body.locked).toBe(false);
      await body.cancel();
    } finally {
      await closeServer(server);
    }
  });
});

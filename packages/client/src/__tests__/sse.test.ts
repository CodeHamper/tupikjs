import { describe, expect, it } from 'vitest';
import { streamSse } from '../sse.js';

function streamOf(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}

describe('@tupik/client — SSE (CLNT-02)', () => {
  it('parses events with event, data, id; comments ignored; multi-line data joined', async () => {
    const text = [
      ': comment',
      '',
      'event: ping',
      'data: hello',
      'data: world',
      'id: 1',
      '',
      'data: only-data',
      '',
      '',
    ].join(String.fromCharCode(10));
    const events: unknown[] = [];
    for await (const event of streamSse(streamOf(text))) events.push(event);
    expect(events).toEqual([
      { event: 'ping', data: 'hello' + String.fromCharCode(10) + 'world', id: '1' },
      // id persists across events (WHATWG last event ID buffer).
      { event: 'message', data: 'only-data', id: '1' },
    ]);
  });
});

describe('@tupik/client — SSE line endings (WHATWG)', () => {
  const events = async (...chunks: string[]): Promise<unknown[]> => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    });
    const out: unknown[] = [];
    for await (const event of streamSse(stream)) out.push(event);
    return out;
  };

  it('accepts a stream separated only by CR', async () => {
    expect(await events('data: a\r\rdata: b\r\r')).toEqual([
      { event: 'message', data: 'a' },
      { event: 'message', data: 'b' },
    ]);
  });

  it('accepts CRLF and treats a CRLF split across chunks as one line break', async () => {
    expect(await events('data: a\r', '\n\r', '\ndata: b\r\n\r\n')).toEqual([
      { event: 'message', data: 'a' },
      { event: 'message', data: 'b' },
    ]);
  });

  it('does not join a CR at a chunk end with a LF that starts a later line', async () => {
    expect(await events('data: a\r', 'data: b\n\n')).toEqual([{ event: 'message', data: 'a\nb' }]);
  });

  it('dispatches a CR-terminated blank line without waiting for the next chunk', async () => {
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({ start(c) { controller = c; } });
    const iterator = streamSse(stream)[Symbol.asyncIterator]();
    controller.enqueue(new TextEncoder().encode('data: live\r\r'));
    const first = await Promise.race([iterator.next(), new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 1000))]);
    expect(first).toEqual({ done: false, value: { event: 'message', data: 'live' } });
    controller.close();
    await iterator.return?.(undefined);
  });

  it('keeps id and retry on the events that follow them', async () => {
    expect(await events('retry: 5\n\nid: 3\n\ndata: x\n\ndata: y\n\n')).toEqual([
      { event: 'message', data: 'x', id: '3', retry: 5 },
      { event: 'message', data: 'y', id: '3', retry: 5 },
    ]);
  });
});

describe('@tupik/client — SSE buffer bound', () => {
  it('throws on a single line exceeding 1 MiB instead of growing unbounded', async () => {
    const huge = 'x'.repeat(1024 * 1024 + 10);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data: ' + huge + '\n\n'));
        controller.close();
      },
    });
    const consume = async (): Promise<void> => {
      for await (const event of streamSse(stream)) void event;
    };
    await expect(consume()).rejects.toThrow();
  });

  it('throws when an unterminated line grows past 1 MiB', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(64 * 1024));
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < 20; i++) controller.enqueue(chunk); // 1.25 MiB, no newline
        controller.close();
      },
    });
    const consume = async (): Promise<void> => {
      for await (const event of streamSse(stream)) void event;
    };
    await expect(consume()).rejects.toThrow();
  });

  it('still parses events up to the bound', async () => {
    const text = 'data: ' + 'a'.repeat(1000) + '\n\n';
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      },
    });
    const events: unknown[] = [];
    for await (const event of streamSse(stream)) events.push(event);
    expect(events).toEqual([{ event: 'message', data: 'a'.repeat(1000) }]);
  });
});

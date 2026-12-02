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
      { event: 'message', data: 'only-data' },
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

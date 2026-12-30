import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { idempotency, MemoryTtlStore } from '../index.js';

const encoder = new TextEncoder();

/**
 * A body of `chunks` pulled on demand (no read-ahead). `failAfter`: pulling past that many chunks throws, which is
 * what an unbounded read of the whole body runs into.
 */
function countingBody(chunks: readonly string[], failAfter = Infinity) {
  const state = { pulls: 0 };
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        const index = state.pulls++;
        if (index >= failAfter) throw new Error('body pulled past the cap');
        const chunk = chunks[index];
        if (chunk === undefined) controller.close();
        else controller.enqueue(encoder.encode(chunk));
      },
    },
    { highWaterMark: 0 },
  );
  return { stream, state };
}

/** Reads `bytes` bytes from the response body and stops there. */
async function readPrefix(response: Response, bytes: number): Promise<string> {
  const reader = response.body!.getReader();
  let text = '';
  const decoder = new TextDecoder();
  while (text.length < bytes) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => undefined);
  return text;
}

function setup(maxBytes: number, makeResponse: () => Response) {
  let runs = 0;
  const app = createApp().register(
    createModule('', { access: 'public' })
      .use(idempotency({ store: new MemoryTtlStore(), principal: false, maxBytes }))
      .post('/pay', {
        handler: () => {
          runs++;
          return makeResponse();
        },
      }),
  );
  const send = () => app.fetch(new Request('https://t.example/pay', { method: 'POST', body: '{}', headers: { 'idempotency-key': 'k' } }));
  return { send, runs: () => runs };
}

describe('idempotency response size cap', () => {
  it('a body past maxBytes reaches the client, is not stored and releases the key, without reading the rest', async () => {
    // 6 + 6 > 8. The third chunk covers the one the clone's tee reads ahead; a fourth pull throws.
    const app = setup(8, () => new Response(countingBody(['aaaaaa', 'bbbbbb', 'cccccc'], 3).stream, { status: 200 }));
    const first = await app.send();
    expect(first.status).toBe(200);
    expect(await readPrefix(first, 12)).toBe('aaaaaabbbbbb');
    // Released and not stored: the retry runs the handler again instead of a 409 or a replay.
    const retry = await app.send();
    expect(retry.status).toBe(200);
    expect(retry.headers.get('idempotent-replayed')).toBeNull();
    expect(app.runs()).toBe(2);
    await retry.body?.cancel();
  });

  it('stops pulling the body right after it passes maxBytes', async () => {
    const body = countingBody(Array.from({ length: 10 }, () => 'abcd'));
    const app = setup(10, () => new Response(body.stream, { status: 200 }));
    const response = await app.send();
    expect(response.status).toBe(200);
    // 4 + 4 + 4 > 10: three chunks, plus at most the one the clone's tee reads ahead. A full read pulls 11 times.
    expect(body.state.pulls).toBeLessThanOrEqual(4);
    expect(await response.text()).toBe('abcd'.repeat(10));
  });

  it('does not read the body at all when content-length is already above maxBytes', async () => {
    const body = countingBody(['abcd', 'efgh', 'ijkl']);
    const app = setup(10, () => new Response(body.stream, { status: 200, headers: { 'content-length': '12' } }));
    const response = await app.send();
    expect(body.state.pulls).toBe(0);
    expect(await response.text()).toBe('abcdefghijkl');
    expect((await app.send()).headers.get('idempotent-replayed')).toBeNull();
    expect(app.runs()).toBe(2);
  });

  it('stores and replays a streamed body that fits in maxBytes', async () => {
    const app = setup(12, () => new Response(countingBody(['abcd', 'efgh', 'ijkl']).stream, { status: 201, headers: { 'x-run': 'yes' } }));
    const first = await app.send();
    expect(first.status).toBe(201);
    expect(await first.text()).toBe('abcdefghijkl');
    const replay = await app.send();
    expect(replay.status).toBe(201);
    expect(replay.headers.get('idempotent-replayed')).toBe('true');
    expect(replay.headers.get('x-run')).toBe('yes');
    expect(await replay.text()).toBe('abcdefghijkl');
    expect(app.runs()).toBe(1);
  });

  it('stores an empty body', async () => {
    const app = setup(8, () => new Response(null, { status: 204 }));
    expect((await app.send()).status).toBe(204);
    const replay = await app.send();
    expect(replay.status).toBe(204);
    expect(replay.headers.get('idempotent-replayed')).toBe('true');
    expect(app.runs()).toBe(1);
  });

  it('stores and replays a null body even when its content-length is above maxBytes', async () => {
    const app = setup(8, () => new Response(null, { status: 202, headers: { 'content-length': '1000' } }));
    expect((await app.send()).status).toBe(202);
    const replay = await app.send();
    expect(replay.status).toBe(202);
    expect(replay.headers.get('idempotent-replayed')).toBe('true');
    expect(await replay.text()).toBe('');
    expect(app.runs()).toBe(1);
  });

  it('releases the key when the response body errors while being read', async () => {
    let calls = 0;
    const app = setup(1024, () => {
      calls++;
      if (calls > 1) return new Response('ok', { status: 200 });
      const stream = new ReadableStream<Uint8Array>({
        pull() {
          throw new Error('body failed');
        },
      });
      return new Response(stream, { status: 200 });
    });
    const first = await app.send();
    expect(first.status).toBeGreaterThanOrEqual(500);
    // Released: the retry runs the handler again instead of answering 409 until pendingTtlMs.
    const retry = await app.send();
    expect(retry.status).toBe(200);
    expect(await retry.text()).toBe('ok');
    expect(app.runs()).toBe(2);
  });
});

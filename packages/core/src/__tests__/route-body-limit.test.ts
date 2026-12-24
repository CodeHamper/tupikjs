import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import type { AppOptions } from '../app.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

const MIB = 1024 * 1024;
const anything: StandardSchemaV1 = { '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value }) } };

const handler = vi.fn((ctx: { body: unknown }) => ({ size: String(ctx.body).length }));

function build(options: AppOptions = {}) {
  handler.mockClear();
  return createApp(options).register(
    createModule()
      .access('public')
      .post('/default', { handler })
      .post('/raised', { bodyLimit: 2 * MIB, handler })
      .post('/raised-schema', { bodyLimit: 2 * MIB, schema: { body: anything }, handler })
      .post('/lowered', { bodyLimit: 8, handler })
      .post('/zero', { bodyLimit: 0, handler }),
  );
}

/** A JSON string whose body has exactly `bytes` bytes. */
const json = (bytes: number): string => '"' + 'x'.repeat(bytes - 2) + '"';

const declared = (path: string, body: string): Request =>
  new Request('http://localhost' + path, {
    method: 'POST',
    body,
    headers: { 'content-type': 'application/json', 'content-length': String(body.length) },
  });

/** The same body without a `content-length`, counted while it is read. */
const chunked = (path: string, body: string): Request =>
  new Request('http://localhost' + path, {
    method: 'POST',
    body: new Blob([body]).stream(),
    headers: { 'content-type': 'application/json' },
    duplex: 'half',
  } as RequestInit);

describe('route bodyLimit', () => {
  describe.each([
    ['content-length', declared],
    ['chunked', chunked],
  ] as const)('%s body', (_name, request) => {
    it.each(['/raised', '/raised-schema'])('%s takes a body above the app limit, up to its own', async (path) => {
      const response = await build().fetch(request(path, json(2 * MIB)));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ size: 2 * MIB - 2 });

      const refused = await build().fetch(request(path, json(2 * MIB + 1)));
      expect(refused.status).toBe(413);
      expect(await refused.json()).toEqual({ code: 'PAYLOAD_TOO_LARGE', message: 'Payload Too Large' });
      expect(handler).not.toHaveBeenCalled();
    });

    it('leaves the other routes at the app limit', async () => {
      expect((await build().fetch(request('/default', json(MIB)))).status).toBe(200);
      expect((await build().fetch(request('/default', json(MIB + 1)))).status).toBe(413);
      expect((await build({ bodyLimit: 16 }).fetch(request('/default', json(17)))).status).toBe(413);
      expect((await build({ bodyLimit: 16 }).fetch(request('/raised', json(17)))).status).toBe(200);
    });

    it('lowers the limit too', async () => {
      expect((await build().fetch(request('/lowered', json(8)))).status).toBe(200);
      expect((await build().fetch(request('/lowered', json(9)))).status).toBe(413);
      expect((await build().fetch(request('/zero', json(2)))).status).toBe(413);
    });

    it.each([{ onRequest: true }, { middlewareFirst: true }])('applies to the clone read behind %o', async ({ onRequest, ...options }: { onRequest?: boolean; middlewareFirst?: boolean }) => {
      const app = (): ReturnType<typeof build> => (onRequest === true ? build(options).onRequest(() => undefined) : build(options));
      expect((await app().fetch(request('/raised', json(MIB + 1)))).status).toBe(200);
      expect((await app().fetch(request('/lowered', json(9)))).status).toBe(413);
    });
  });

  it.each([Number.NaN, Infinity, -1, '1024' as unknown as number])('refuses %s at registration, naming the route', (bodyLimit) => {
    const module = createModule('/files').access('public').post('/import', { bodyLimit, handler });
    const app = createApp();
    expect(() => app.register(module)).toThrow(new RangeError('POST /files/import: bodyLimit must be a non-negative number'));
    expect(app.routes).toEqual([]);
  });

  it.each([Number.NaN, Infinity, -1])('createApp still refuses %s', (bodyLimit) => {
    expect(() => createApp({ bodyLimit })).toThrow(new RangeError('bodyLimit must be a non-negative number'));
  });
});

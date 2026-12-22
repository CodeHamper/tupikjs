import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import type { AppOptions } from '../app.js';
import { classify } from '../data-classes.js';
import { inspectRoutes } from '../meta.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

const opaque = (): StandardSchemaV1<unknown, { id: number }> => ({
  '~standard': { version: 1, vendor: 'opaque', validate: (value) => ({ value: value as { id: number } }) },
});
const USER = { type: 'object', properties: { id: { type: 'number' } } };
const known = (): StandardSchemaV1 => Object.assign(opaque(), { jsonSchema: USER });

function build(response: Record<number, StandardSchemaV1>, options: AppOptions = {}, status = 200) {
  return createApp(options).register(
    createModule().get('/u', {
      access: 'public',
      schema: { response },
      handler: (ctx) => ctx.status(status).json({ id: 1, passwordHash: 'x' }),
    }),
  );
}
const unshaped = (app: Parameters<typeof inspectRoutes>[0]): unknown => inspectRoutes(app)[0]?.meta.unshaped;

describe('responses whose undeclared fields cannot be cut', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('are listed in the route meta by status', () => {
    expect(unshaped(build({ 200: opaque(), 201: known(), 202: opaque() }))).toEqual([200, 202]);
  });

  it('are not listed when the fields are known, or shaping is off or done by the schema', () => {
    expect(unshaped(build({ 200: known() }))).toBeUndefined();
    expect(unshaped(build({ 200: classify(opaque(), {}, { fields: ['id'] }) }))).toBeUndefined();
    expect(unshaped(build({ 200: opaque() }, { schemaConverter: () => USER }))).toBeUndefined();
    expect(unshaped(build({ 200: opaque() }, { response: 'off' }))).toBeUndefined();
    expect(unshaped(build({ 200: opaque() }, { response: 'validate' }))).toBeUndefined();
  });

  it('warn once at registration in dev, naming the route, the status and the fix', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    build({ 200: opaque() });
    expect(warn).not.toHaveBeenCalled();
    build({ 200: opaque() }, { dev: true });
    expect(warn).toHaveBeenCalledTimes(1);
    const text = String(warn.mock.calls[0]?.[0]);
    for (const part of ['GET /u', '200', 'schemaConverter', 'fields']) expect(text).toContain(part);
  });

  it('warn in dev when the handler answers a success status that declares no schema', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const send = async (options: AppOptions, status: number): Promise<void> => {
      const app = build({ 200: known() }, options, status);
      await app.fetch(new Request('http://localhost/u'));
      await app.fetch(new Request('http://localhost/u'));
    };
    await send({}, 201);
    await send({ dev: true }, 200);
    await send({ dev: true }, 404);
    expect(warn).not.toHaveBeenCalled();
    await send({ dev: true }, 201);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/GET \/u.*201/);
  });
});

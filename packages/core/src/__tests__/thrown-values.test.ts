import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';

const THROWN: readonly [string, unknown][] = [
  ['string', 'token=abc'],
  ['object', { code: 'E', secret: 's' }],
  ['object', null],
  ['number', 42],
];

function appThrowing(value: unknown) {
  return createApp().register(
    createModule('/x').get('/', {
      access: 'public',
      handler: () => {
        throw value;
      },
    }),
  );
}

describe('a thrown value that is not an Error', () => {
  it.each(THROWN)('reaches onError as an Error with the %s in cause, and the message names only its typeof', async (kind, value) => {
    const seen: unknown[] = [];
    const app = appThrowing(value).onError((error) => {
      seen.push(error);
      return new Response('handled', { status: 500 });
    });
    expect(await (await app.fetch(new Request('http://t/x'))).text()).toBe('handled');
    const error = seen[0] as Error;
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe(`thrown ${kind}`);
    expect(error.cause).toBe(value);
  });

  it('keeps an Error as it was thrown', async () => {
    const thrown = new TypeError('boom');
    let seen: unknown;
    const app = appThrowing(thrown).onError((error) => {
      seen = error;
    });
    expect((await app.fetch(new Request('http://t/x'))).status).toBe(500);
    expect(seen).toBe(thrown);
  });

  it('answers a generic 500 without hooks, never echoing the value', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await createApp({ exposeErrors: true })
      .register(createModule('/x').get('/', { access: 'public', handler: () => { throw 'token=abc'; } }))
      .fetch(new Request('http://t/x'));
    log.mockRestore();
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('token=abc');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { classify, compileResponseShaper } from '../data-classes.js';
import type { ResponseMode } from '../data-classes.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

/**
 * The value that leaves the API is what `JSON.stringify` writes, not the object the handler returned: `toJSON`
 * and accessors (ORM entities, documents) may hold a secret field where its own properties do not show it.
 */
const HASH = 'HASH-VALUE';

function passthrough(jsonSchema: Record<string, unknown>): StandardSchemaV1 {
  return Object.assign({ '~standard': { version: 1 as const, vendor: 'test', validate: (value: unknown) => ({ value }) } }, { jsonSchema });
}

const USER = {
  type: 'object',
  properties: { id: { type: 'number' }, name: { type: 'string' }, passwordHash: { type: 'string', 'x-data-class': 'secret' } },
};
const SCHEMAS = {
  direct: { json: USER, wrap: (value: unknown) => value },
  list: { json: { type: 'array', items: USER }, wrap: (value: unknown) => [value] },
  nested: { json: { type: 'object', properties: { user: USER } }, wrap: (value: unknown) => ({ user: value }) },
  record: {
    json: { type: 'object', properties: { byId: { type: 'object', additionalProperties: USER } } },
    wrap: (value: unknown) => ({ byId: { a: value } }),
  },
} as const;

class Entity {
  readonly #row = { id: 1, name: 'Ana', passwordHash: HASH };
  toJSON(): unknown {
    return { ...this.#row };
  }
}
class SelfJson {
  id = 1;
  name = 'Ana';
  passwordHash = HASH;
  toJSON(): unknown {
    return this;
  }
}
class Doc {
  readonly _doc = { id: 1, name: 'Ana', passwordHash: HASH };
  get id(): number {
    return this._doc.id;
  }
  get name(): string {
    return this._doc.name;
  }
  get passwordHash(): string {
    return this._doc.passwordHash;
  }
}
class Aliased {
  id = 1;
  name = 'Ana';
  _hash = HASH;
  get passwordHash(): string {
    return this._hash;
  }
}
function ownAccessor(): unknown {
  const data = { passwordHash: HASH };
  return {
    id: 1,
    name: 'Ana',
    data,
    get passwordHash(): string {
      return data.passwordHash;
    },
  };
}
/** `toJSON` is an own property that returns the object itself: a copy must not carry it. */
function selfArrow(): unknown {
  const dto = { id: 1, name: 'Ana', passwordHash: HASH, toJSON: (): unknown => dto };
  return dto;
}

const VALUES: Record<string, () => unknown> = {
  'plain object': () => ({ id: 1, name: 'Ana', passwordHash: HASH }),
  toJSON: () => new Entity(),
  'toJSON that returns itself': () => new SelfJson(),
  'own toJSON that returns the original': selfArrow,
  'prototype getter over a wrapped row': () => new Doc(),
  'prototype getter over a renamed field': () => new Aliased(),
  'own getter over another field': ownAccessor,
};

async function send(mode: ResponseMode, status: number, json: Record<string, unknown>, value: unknown, dev = false): Promise<Response> {
  const app = createApp({ response: mode, dev }).register(
    createModule().get('/', { access: 'public', schema: { response: { 200: passthrough(json) } }, handler: (ctx) => ctx.status(status).json(value) }),
  );
  return app.fetch(new Request('http://localhost/'));
}

describe('secret fields never leave the API, however the value serializes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  for (const mode of ['strip', 'off', 'validate'] as const) {
    for (const status of [200, 201]) {
      for (const [shape, { json, wrap }] of Object.entries(SCHEMAS)) {
        it.each(Object.keys(VALUES))(`${mode}, status ${status}, ${shape}: %s`, async (kind) => {
          const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
          const response = await send(mode, status, json, wrap(VALUES[kind]?.()));
          const body = await response.text();
          expect(response.status).toBe(status);
          expect(body).not.toContain(HASH);
          // The rest of the row still arrives (a getter's value only when the declared fields are read).
          expect(body).toContain('1');
          // The log names the field once per response, and only the field.
          expect(warn.mock.calls.flat().join('\n')).toContain('passwordHash"');
          expect(warn.mock.calls.flat().join('\n')).not.toContain(HASH);
        });
      }
    }
  }

  it('keeps every other field of a toJSON entity', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await send('off', 200, SCHEMAS.record.json, { byId: { a: new Entity(), b: { id: 2, name: 'Bia' } } });
    expect(await response.json()).toEqual({ byId: { a: { id: 1, name: 'Ana' }, b: { id: 2, name: 'Bia' } } });
  });

  it('answers 500 in dev for a secret behind toJSON or a getter', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const value of [new Entity(), new Doc()]) {
      const response = await send('off', 200, USER, value, true);
      expect(response.status).toBe(500);
      expect(await response.text()).not.toContain(HASH);
    }
  });

  it('leaves values without the secret alone: dates, class instances, empty dictionaries', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const at = new Date(0);
    const value = { byId: { a: { id: 1, name: 'Ana', at } }, tags: [], none: null };
    const response = await send('off', 200, SCHEMAS.record.json, value);
    expect(await response.json()).toEqual({ byId: { a: { id: 1, name: 'Ana', at: at.toISOString() } }, tags: [], none: null });
    expect(warn).not.toHaveBeenCalled();
  });

  it('removes a whole secret object reached through a getter, under its other name too', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    class Account {
      id = 1;
      _keys = { signing: HASH };
      get keys(): unknown {
        return this._keys;
      }
    }
    const json = { type: 'object', properties: { id: { type: 'number' }, keys: { type: 'object', 'x-data-class': 'secret' } } };
    expect(await (await send('off', 200, json, new Account())).json()).toEqual({ id: 1 });
    const inner = { type: 'object', properties: { keys: { type: 'object', properties: { signing: { type: 'string', 'x-data-class': 'secret' } } } } };
    expect(await (await send('off', 200, inner, new Account())).json()).toEqual({ id: 1, _keys: {} });
  });

  it('leaves no trace of the key and keeps the other values as they are', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const shape = compileResponseShaper({ 200: passthrough(USER) }, { mode: 'off', converter: undefined, dev: false, label: 'GET /' });
    const render = (): string => 'x';
    const at = new Date(0);
    const out = shape?.({ id: 1, passwordHash: HASH, render, at, none: undefined }, 200) as Record<string, unknown>;
    expect(Object.keys(out)).toEqual(['id', 'render', 'at', 'none']);
    expect(out).toMatchObject({ render, at });
  });

  it('works for a field classified by path, without a JSON Schema', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const schema = classify(
      { '~standard': { version: 1 as const, vendor: 'test', validate: (value: unknown) => ({ value: value as { id: number; passwordHash: string } }) } },
      { passwordHash: 'secret' },
    );
    const app = createApp().register(
      createModule().get('/', { access: 'public', schema: { response: { 200: schema } }, handler: () => new Entity() }),
    );
    expect(await (await app.fetch(new Request('http://localhost/'))).json()).toEqual({ id: 1, name: 'Ana' });
  });
});

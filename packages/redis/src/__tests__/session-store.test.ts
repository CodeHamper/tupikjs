import { createApp, createModule } from '@tupik/core';
import { session } from '@tupik/middleware';
import type { SessionRecord } from '@tupik/middleware';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RedisSessionStore } from '../index.js';
import type { RedisCommands } from '../index.js';
import { backends, freshPrefix } from './backends.js';
import type { Backend } from './backends.js';

const MINUTE = 60_000;

/** A record that lives for `lifetime` ms from now. */
function live(data: unknown, userId?: string, lifetime = MINUTE, lineage?: string): SessionRecord {
  const now = Date.now();
  return {
    data,
    ...(userId === undefined ? {} : { userId }),
    ...(lineage === undefined ? {} : { lineage }),
    createdAt: now,
    expiresAt: now + lifetime,
    absoluteExpiresAt: now + 100 * MINUTE,
  };
}

describe('commands of RedisSessionStore', () => {
  it('declare the keys they know, in one cluster slot, and carry values as arguments, never inside a script', async () => {
    const calls: string[][] = [];
    const store = new RedisSessionStore({ client: { command: async (args) => (calls.push(args), null) } });
    const record = live('VALUE', 'USER}', MINUTE, 'LINE');
    await store.get('KEY');
    await store.set('KEY', record);
    await store.set('KEY', live('VALUE'));
    await store.touch('KEY', record);
    await store.extend('KEY', record.expiresAt);
    await store.rotate('KEY', 'NEW');
    await store.delete('KEY');
    await store.destroy('KEY', record);
    await store.destroy('KEY', live('VALUE', 'USER}'));
    await store.deleteByUser('USER}');
    const [one, index] = ['tupik:{sess}:s:KEY', 'tupik:{sess}:u:USER}'];
    expect(calls.map(([name, first, count, ...rest]) => (name === 'EVAL' ? rest.slice(0, Number(count)) : [name, first]))).toEqual([
      ['HMGET', one], [one, index], [one], [one, index], [one], [one, 'tupik:{sess}:s:NEW'], [one], [one, index], [one], [index],
    ]);
    for (const [name, source] of calls) if (name === 'EVAL') expect(source).not.toMatch(/KEY\b|NEW|VALUE|USER|LINE/);
  });

  it('read garbage as no session', async () => {
    for (const reply of [null, [], [null, null], ['{}', null], ['not json', '1']]) {
      const store = new RedisSessionStore({ client: { command: async () => reply } });
      expect(await store.get('k')).toBeUndefined();
      expect(await store.rotate('k', 'n')).toBeUndefined();
    }
  });
});

describe.each(backends)('RedisSessionStore on %s', (_name, open) => {
  let backend: Backend;
  beforeAll(async () => {
    backend = await open();
  });
  afterAll(() => backend.close());

  function start(): { store: RedisSessionStore; ask: (name: string, key: string, ...args: string[]) => Promise<unknown>; prefix: string } {
    const prefix = freshPrefix();
    const store = new RedisSessionStore({ client: backend.client, prefix });
    return { store, prefix, ask: (name, key, ...args) => backend.client.command([name, prefix + key, ...args]) };
  }

  it('keeps the expiry of a session and of its index in milliseconds, through every write', async () => {
    const { store, ask } = start();
    const left = async (key: string): Promise<number> => Number(await ask('PTTL', key));
    const expectLeft = async (key: string, ms: number): Promise<void> => {
      const value = await left(key);
      expect(value).toBeGreaterThan(ms - 10_000);
      expect(value).toBeLessThanOrEqual(ms);
    };
    await store.set('a', live(1, 'u', 100_000));
    await store.set('b', live(2, 'u', 300_000));
    await expectLeft('s:a', 100_000);
    await expectLeft('u:u', 300_000);
    // A shorter session does not shorten the index of the others.
    await store.touch('a', live(1, 'u', 50_000));
    await expectLeft('s:a', 50_000);
    await expectLeft('u:u', 300_000);
    await store.extend('a', Date.now() + 500_000);
    await expectLeft('s:a', 500_000);
    await expectLeft('u:u', 500_000);
    await store.rotate('a', 'c');
    await expectLeft('s:c', 500_000);
    await expectLeft('u:u', 500_000);
    expect(await left('s:a')).toBe(-2);
  });

  it('keeps in the index the live sessions of the user and nothing else', async () => {
    const { store, prefix, ask } = start();
    const members = async (userId: string): Promise<string[]> =>
      ((await ask('ZRANGE', `u:${userId}`, '0', '-1')) as unknown[]).map((member) => String(member).slice(prefix.length + 2)).sort();
    for (const key of ['a', 'b', 'c']) await store.set(key, live(key, 'u'));
    await store.rotate('a', 'a2');
    await store.delete('b');
    expect(await members('u')).toEqual(['a2', 'c']);
    // The user of a key can change, and end.
    await store.set('c', live('c', 'v'));
    expect([await members('u'), await members('v')]).toEqual([['a2'], ['c']]);
    await store.touch('c', live('c'));
    expect(await members('v')).toEqual([]);
    // Replaced by a rotation: the session that was there leaves the index of its own user.
    await store.set('d', live('d', 'v'));
    await store.rotate('a2', 'd');
    expect([await members('u'), await members('v')]).toEqual([['d'], []]);
    // An entry whose session expired leaves with the next write.
    await ask('ZADD', 'u:u', '1', `${prefix}s:expired`);
    await store.set('e', live('e', 'u'));
    expect(await members('u')).toEqual(['d', 'e']);
    expect(await store.deleteByUser('u')).toBe(2);
    expect(Number(await ask('EXISTS', 'u:u'))).toBe(0);
  });

  it('counts in deleteByUser only the sessions that were live', async () => {
    const { store, prefix, ask } = start();
    await store.set('a', live(1, 'u'));
    await ask('ZADD', 'u:u', String(Date.now() + MINUTE), `${prefix}s:gone`);
    expect(await store.deleteByUser('u')).toBe(1);
  });

  it('a record that is already past its expiry is not kept', async () => {
    const { store, ask } = start();
    await store.set('k', live(1, 'u', MINUTE));
    await store.set('k', live(1, 'u', -1));
    expect(await store.get('k')).toBeUndefined();
    expect(await store.deleteByUser('u')).toBe(0);
    expect(Number(await ask('EXISTS', 's:k'))).toBe(0);
  });

  /** Two instances of an app on one Redis. `before` runs ahead of each command, so a rival can land at any of them. */
  function app() {
    const prefix = freshPrefix();
    const gate = { pass: async (): Promise<void> => undefined };
    const client: RedisCommands = { command: async (args) => (await gate.pass(), backend.client.command(args)) };
    const instance = () => {
      const sessions = session<{ n: number }>({ store: new RedisSessionStore({ client, prefix }) });
      const module = createModule('', { access: 'public' })
        .use(sessions)
        .post('/login', { handler: async (ctx) => (await sessions.get(ctx).create({ n: 0 }, { userId: 'u1' }), {}) })
        .post('/set', { handler: async (ctx) => (await sessions.get(ctx).update({ n: 2 }), { kept: sessions.get(ctx).id !== undefined }) })
        .post('/rotate', { handler: async (ctx) => (await sessions.get(ctx).rotate(), {}) })
        .post('/logout', {
          handler: async (ctx) => {
            const kept = sessions.get(ctx).id !== undefined;
            await sessions.get(ctx).destroy();
            return { kept };
          },
        })
        .post('/logout-all', { handler: async (ctx) => ({ count: await sessions.get(ctx).revokeAll() }) })
        .post('/me', { handler: (ctx) => ({ data: sessions.get(ctx).data ?? null }) });
      const target = createApp().onError(() => new Response(null, { status: 500 })).register(module);
      return async (path: string, cookie = ''): Promise<{ body: Record<string, unknown>; cookie: string }> => {
        const response = await target.fetch(new Request(`https://t.example${path}`, { method: 'POST', headers: { cookie } }));
        const issued = response.headers.getSetCookie().find((value) => !value.includes('Max-Age=0'));
        return { body: response.status === 200 ? ((await response.json()) as Record<string, unknown>) : {}, cookie: issued?.split(';')[0] ?? '' };
      };
    };
    return { gate, a: instance(), b: instance() };
  }

  /** Runs `outer` with the whole of `inner` right before its command number `at`; false when `outer` has no such one. */
  async function runInside(gate: { pass: () => Promise<void> }, at: number, outer: () => Promise<unknown>, inner: () => Promise<unknown>): Promise<boolean> {
    let step = 0;
    let landed = false;
    const count = async (): Promise<void> => {
      step += 1;
      if (step !== at + 1) return;
      landed = true;
      gate.pass = async () => undefined;
      await inner();
      gate.pass = count;
    };
    gate.pass = count;
    await outer();
    gate.pass = async () => undefined;
    if (!landed) await inner();
    return landed;
  }

  it.each(['/set', '/logout', '/rotate', '/logout-all'])('a rotation next to %s on another instance, at every command of either', { timeout: 30_000 }, async (rival) => {
    for (const rotationFirst of [true, false]) {
      let rounds = 0;
      const outcomes: boolean[] = [];
      for (let inside = true; inside; rounds += 1) {
        const { gate, a, b } = app();
        const { cookie } = await a('/login');
        const answers: { rotation?: Awaited<ReturnType<typeof a>>; other?: Awaited<ReturnType<typeof a>> } = {};
        const rotate = async (): Promise<unknown> => (answers.rotation = await a('/rotate', cookie));
        const run = async (): Promise<unknown> => (answers.other = await b(rival, cookie));
        inside = await (rotationFirst ? runInside(gate, rounds, rotate, run) : runInside(gate, rounds, run, rotate));
        const { rotation, other } = answers;
        const data = async (id = ''): Promise<unknown> => (await a('/me', id)).body['data'];
        expect(await data(cookie)).toBeNull();
        const moved = await data(rotation?.cookie);
        if (rival === '/set') {
          // An accepted update moved along; a refused one left no trace.
          expect(moved).toEqual({ n: other?.body['kept'] === true ? 2 : 0 });
        } else if (rival === '/rotate') {
          expect([moved, await data(other?.cookie)].filter((each) => each !== null)).toEqual([{ n: 0 }]);
        } else {
          // Whoever still had the session ended it, also when its id was an old one by then.
          const ended = other?.body['kept'] === true || other?.body['count'] === 1;
          expect(moved).toEqual(ended ? null : { n: 0 });
          outcomes.push(ended);
        }
      }
      expect(rounds).toBeGreaterThanOrEqual(3);
      if (outcomes.length > 0) expect(outcomes).toContain(true);
    }
  });
});

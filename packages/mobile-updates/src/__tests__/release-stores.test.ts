import { PGlite } from '@electric-sql/pglite';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createD1ReleaseStore, createMemoryReleaseStore, createPgReleaseStore, releaseStoreSchema } from '../index.js';
import type { Deployment, InstallRecord, Release, ReleaseStore, Timeline } from '../index.js';
import { DAY, fullTarget } from './support.js';

/** One contract, three stores: in memory, PostgreSQL (PGlite) and the D1 of workerd. */
interface Backend {
  store(prefix: string): Promise<ReleaseStore>;
  close(): Promise<void>;
}

const statements = (prefix: string) => releaseStoreSchema({ prefix }).split(';').filter((each) => each.trim() !== '');

const backends: Record<string, () => Promise<Backend>> = {
  memory: async () => ({ store: async () => createMemoryReleaseStore(), close: async () => undefined }),
  PostgreSQL: async () => {
    const database = await PGlite.create();
    return {
      async store(prefix) {
        for (const sql of statements(prefix)) await database.query(sql);
        return createPgReleaseStore(database, { prefix });
      },
      close: () => database.close(),
    };
  },
  D1: async () => {
    const runtime = new Miniflare(convertV4MiniflareOptions({ modules: true, script: 'export default { fetch: () => new Response(null) }', d1Databases: ['DB'] }));
    const database = await runtime.getD1Database('DB');
    return {
      async store(prefix) {
        await database.batch(statements(prefix).map((sql) => database.prepare(sql)));
        return createD1ReleaseStore(database, { prefix });
      },
      close: () => runtime.dispose(),
    };
  },
};

const release: Release = {
  ...fullTarget, releaseId: 'r1', createdAt: 1, bundle: { sha256: 'a'.repeat(64), size: 3 }, assets: [{ path: "it's \"ok\".png", sha256: 'b'.repeat(64), size: 0 }],
};
const deployment: Deployment = {
  id: 'r1', releaseId: 'r1', kind: 'publish', baseId: null, rollout: 12.5, createdAt: 1_800_000_000_000, signature: 's', filesUrl: 'https://x.test', by: 'ci',
};
const first: Timeline = { deployments: [deployment], pruning: [] };
const second: Timeline = { deployments: [deployment, { ...deployment, id: 'r2', releaseId: 'r2' }], pruning: ['r0'] };

describe.each(Object.entries(backends))('ReleaseStore: %s', (_name, open) => {
  let backend: Backend;
  let store: ReleaseStore;
  let tables = 0;
  beforeAll(async () => { backend = await open(); }, 60_000);
  beforeEach(async () => { store = await backend.store(`t${(tables += 1)}`); });
  afterAll(() => backend?.close());

  it('keeps a release as it was first saved', async () => {
    expect(await store.getRelease(release)).toBeUndefined();
    expect(await store.createRelease(release)).toBe(true);
    expect(await store.createRelease({ ...release, bundle: { sha256: 'c'.repeat(64), size: 9 } })).toBe(false);
    expect(await store.getRelease(release)).toEqual(release);
    for (const other of [{ appId: 'other' }, { channel: 'preview' }, { releaseId: 'r9' }]) expect(await store.getRelease({ ...release, ...other })).toBeUndefined();
  });

  it('lists and deletes the releases of one app', async () => {
    for (const each of [release, { ...release, releaseId: 'r2' }, { ...release, channel: 'preview' }, { ...release, appId: 'other' }]) await store.createRelease(each);
    expect(await store.listReleases('acme')).toHaveLength(3);
    await store.deleteRelease({ ...release, releaseId: 'r2' });
    await store.deleteRelease({ ...release, releaseId: 'never' });
    expect((await store.listReleases('acme')).map(({ channel, releaseId }) => `${channel}/${releaseId}`).sort()).toEqual(['preview/r1', 'production/r1']);
    expect(await store.listReleases('other')).toHaveLength(1);
  });

  it('saves a timeline only over the revision it was read at', async () => {
    expect(await store.getTimeline(fullTarget)).toBeUndefined();
    expect(await store.saveTimeline(fullTarget, first, 1)).toBe(false);
    expect(await store.saveTimeline(fullTarget, first, undefined)).toBe(true);
    expect(await store.saveTimeline(fullTarget, second, undefined)).toBe(false);
    const stored = await store.getTimeline(fullTarget);
    expect(stored?.timeline).toEqual(first);
    expect(await store.saveTimeline(fullTarget, second, stored?.revision)).toBe(true);
    expect(await store.saveTimeline(fullTarget, first, stored?.revision)).toBe(false);
    expect((await store.getTimeline(fullTarget))?.timeline).toEqual(second);
  });

  it('gives one of many writers of the same revision', async () => {
    const created = await Promise.all(Array.from({ length: 10 }, () => store.saveTimeline(fullTarget, first, undefined)));
    expect(created.filter(Boolean)).toHaveLength(1);
    const revision = (await store.getTimeline(fullTarget))?.revision;
    const saved = await Promise.all(Array.from({ length: 10 }, () => store.saveTimeline(fullTarget, second, revision)));
    expect(saved.filter(Boolean)).toHaveLength(1);
  });

  it('has a timeline for each app, channel, platform and runtime version', async () => {
    await store.saveTimeline(fullTarget, first, undefined);
    for (const other of [{ appId: 'other' }, { channel: 'preview' }, { platform: 'ios' as const }, { runtimeVersion: '2' }]) {
      expect(await store.getTimeline({ ...fullTarget, ...other })).toBeUndefined();
    }
  });

  it('counts each installation once, in the release it runs now', async () => {
    const day = 20_000 * DAY;
    const install = (installation: string, releaseId: string, extra: Partial<InstallRecord> = {}) => store.recordInstall({ ...fullTarget, installation, releaseId, day, ...extra });
    await install('i1', 'r1');
    await install('i1', 'r1');
    await install('i1', 'r2');
    await install('i2', 'r2', { day: day - DAY });
    await install('i3', 'built-in');
    await install('i4', 'r2', { day: day - 5 * DAY });
    await install('i5', 'r2', { channel: 'preview' });
    await install('i1', 'r9', { appId: 'other' });
    const row = { platform: 'android', runtimeVersion: '1' };
    expect(await store.adoption('acme', 'production', day - DAY)).toEqual([{ ...row, releaseId: 'r2', installations: 2 }, { ...row, releaseId: 'built-in', installations: 1 }]);
    await store.deleteInstalls('acme', day);
    expect(await store.adoption('acme', 'production', 0)).toEqual([{ ...row, releaseId: 'built-in', installations: 1 }, { ...row, releaseId: 'r2', installations: 1 }]);
    expect(await store.adoption('other', 'production', 0)).toHaveLength(1);
  });
});

it('takes only a plain prefix', () => {
  expect(releaseStoreSchema()).toContain('tupik_updates_releases');
  expect(() => releaseStoreSchema({ prefix: 'x; DROP TABLE y' })).toThrow(/prefix/);
});

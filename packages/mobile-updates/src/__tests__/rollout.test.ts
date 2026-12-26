import { describe, expect, it } from 'vitest';
import { createMemoryReleaseStore, createPublisher, createSigner, rolloutPosition } from '../index.js';
import type { ReleaseStore } from '../index.js';
import { selectDeployment } from '../rollout.js';
import { bytes, DAY, fullTarget, installations, otherKeys, setup, target } from './support.js';
import type { Setup } from './support.js';

const devices = installations(2000);

async function included({ service }: Setup, releaseId: string, current?: string): Promise<Set<string>> {
  const got = new Set<string>();
  for (const id of devices) if ((await service.manifest(fullTarget, id, current))?.id === releaseId) got.add(id);
  return got;
}

describe('rollout', () => {
  it('gives an installation the same place for a release every time, spread evenly', async () => {
    // Written down: a change of the formula would move devices in the middle of a rollout.
    expect(await rolloutPosition('acme', 'r1', 'installation-000000')).toBeCloseTo(12.574981, 5);
    const places = await Promise.all(devices.map((id) => rolloutPosition('acme', 'r1', id)));
    expect(Math.min(...places)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...places)).toBeLessThan(100);
    for (const limit of [10, 50, 90]) {
      const share = (places.filter((place) => place < limit).length / devices.length) * 100;
      expect(Math.abs(share - limit)).toBeLessThan(4);
    }
  });

  it('keeps every device that is in while the percentage grows', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2', { rollout: 10 });
    const publisher = server.publisher();
    let before = await included(server, 'r2');
    expect(before.size).toBeGreaterThan(120);
    expect(before.size).toBeLessThan(280);
    expect(await included(server, 'r2')).toEqual(before);
    for (const percentage of [25, 60, 100]) {
      expect(await publisher.setRollout(target, percentage)).toMatchObject({ id: 'r2', rollout: percentage });
      const after = await included(server, 'r2');
      expect([...before].every((id) => after.has(id))).toBe(true);
      expect(after.size).toBeGreaterThan(before.size);
      before = after;
    }
    expect(before.size).toBe(devices.length);
  });

  it('picks other devices first for another release', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2', { rollout: 20 });
    const second = await included(server, 'r2');
    await server.publish('r3', { rollout: 20 });
    const third = await included(server, 'r3');
    const both = [...second].filter((id) => third.has(id)).length;
    expect(both).toBeLessThan(second.size / 2);
  });

  it('serves the complete release under it to the other devices, and to one without an id', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2', { rollout: 0 });
    expect((await server.service.manifest(fullTarget, devices[0]))?.id).toBe('r1');
    expect((await server.service.manifest(fullTarget))?.id).toBe('r1');
    // A release over an unfinished rollout takes its place: the devices left out still get the complete one.
    await server.publish('r3', { rollout: 0 });
    expect((await server.service.manifest(fullTarget, devices[0]))?.id).toBe('r1');
    expect((await server.service.status(fullTarget)).previous?.id).toBe('r1');
  });

  it('offers nothing before the first release, nor to a device out of the first one', async () => {
    const server = await setup();
    expect(await server.service.manifest(fullTarget, devices[0])).toBeUndefined();
    await server.publish('r1', { rollout: 0 });
    expect(await server.service.manifest(fullTarget, devices[0])).toBeUndefined();
  });

  it('offers nothing to a device that is already there, or ahead after the percentage went down', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2');
    expect(await server.service.manifest(fullTarget, devices[0], 'r2')).toBeUndefined();
    await server.publisher().setRollout(target, 0);
    expect(await server.service.manifest(fullTarget, devices[0], 'r2')).toBeUndefined();
    expect((await server.service.manifest(fullTarget, devices[0], 'built-in'))?.id).toBe('r1');
  });

  it('changes only the current release', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2');
    await expect(server.service.setRollout(fullTarget, 'r1', 5)).rejects.toMatchObject({ status: 409, code: 'NOT_CURRENT' });
    await expect(server.service.setRollout({ ...fullTarget, channel: 'preview' }, 'r1', 5)).rejects.toMatchObject({ code: 'NOT_CURRENT' });
  });

  it('chooses nothing in an empty timeline', async () => {
    expect(await selectDeployment('acme', { deployments: [], pruning: [] }, undefined, undefined)).toBeUndefined();
  });
});

describe('rollback', () => {
  it('brings the release before back with one write, from the files that were always there', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2');
    const files = server.assets.keys();
    const old = await server.service.manifest(fullTarget, devices[0], 'built-in');
    server.requests.length = 0;
    const { deployment, replayed } = await server.publisher().rollback(target);
    expect(server.requests).toEqual([
      'GET /v1/apps/acme/channels/production/status',
      'GET /v1/apps/acme/channels/production/releases/r1',
      'POST /v1/apps/acme/channels/production/rollback',
    ]);
    expect(replayed).toBe(false);
    expect(deployment).toMatchObject({ releaseId: 'r1', kind: 'rollback', replacedId: 'r2', rollout: 100 });
    expect(server.assets.keys()).toEqual(files);

    const first = await server.service.manifest(fullTarget, devices[0], 'r2');
    // Same files, newer date: an app on r2 takes it although r1 is older.
    expect(first).toMatchObject({ id: `r1.r${deployment.createdAt}` });
    expect(first?.sha256).toBe((await server.service.release({ ...fullTarget, releaseId: 'r1' })).bundle.sha256);
    expect(first?.createdAt).toBeGreaterThan(server.clock.now - 1);
    expect(old?.id).toBe('r2');
    // A device that never left r1 has nothing to download.
    expect(await server.service.manifest(fullTarget, devices[0], 'r1')).toBeUndefined();
  });

  it('serves every file of the release it brought back', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2');
    await server.publisher().rollback(target);
    const manifest = await server.service.manifest(fullTarget, devices[0], 'r2');
    for (const url of [manifest?.bundleUrl, ...(manifest?.assets ?? []).map((asset) => asset.url)]) {
      const response = await server.fetch(url ?? '');
      expect(response.status).toBe(200);
      expect(await response.text()).toMatch(/ r1$/);
    }
  });

  it('goes further back the second time, never to the release that was taken out', async () => {
    const server = await setup();
    for (const id of ['r1', 'r2', 'r3']) await server.publish(id);
    const publisher = server.publisher();
    expect((await publisher.rollback(target)).deployment.releaseId).toBe('r2');
    expect((await publisher.rollback(target)).deployment.releaseId).toBe('r1');
    await expect(publisher.rollback(target)).rejects.toThrow(/no earlier release/);
    await expect(server.service.rollback(fullTarget, { from: (await publisher.status(target)).current?.id ?? '' }, 'x')).rejects.toMatchObject({ code: 'NO_PREVIOUS_RELEASE' });
    // The next release goes over it as usual, and has it as its base.
    await server.publish('r4');
    expect((await publisher.rollback(target)).deployment.releaseId).toBe('r1');
  });

  it('leaves an unfinished rollout for the complete release under it', async () => {
    const server = await setup();
    await server.publish('r1');
    await server.publish('r2', { rollout: 10 });
    await server.publisher().rollback(target);
    const [inside = ''] = devices;
    expect((await server.service.manifest(fullTarget, inside, 'r2'))?.id).toMatch(/^r1\.r/);
    await expect(server.publisher().setRollout(target, 50)).rejects.toMatchObject({ code: 'ROLLBACK_IS_COMPLETE' });
    expect(await server.publisher().setRollout(target, 100)).toMatchObject({ kind: 'rollback' });
  });

  it('goes to the release that is asked for, and refuses one that is not there', async () => {
    const server = await setup();
    for (const id of ['r1', 'r2', 'r3']) await server.publish(id);
    const publisher = server.publisher();
    await expect(publisher.rollback(target, { to: 'r9' })).rejects.toMatchObject({ code: 'RELEASE_NOT_FOUND' });
    await expect(server.service.rollback(fullTarget, { from: 'r3', to: 'r9' }, 'x')).rejects.toMatchObject({ code: 'RELEASE_NOT_FOUND' });
    await expect(publisher.rollback(target, { to: 'r3' })).rejects.toMatchObject({ code: 'ALREADY_CURRENT' });
    expect((await publisher.rollback(target, { to: 'r1' })).deployment.releaseId).toBe('r1');
  });

  it('does the work once when it is asked twice, and refuses one made for an older state', async () => {
    const server = await setup({ signer: true });
    await server.publish('r1');
    await server.publish('r2');
    const first = await server.service.rollback(fullTarget, { from: 'r2' }, 'ops');
    expect(await server.service.rollback(fullTarget, { from: 'r2' }, 'ops')).toEqual({ ...first, replayed: true });
    expect((await server.service.status(fullTarget)).history).toHaveLength(3);
    await server.publish('r3');
    await expect(server.service.rollback(fullTarget, { from: 'r2' }, 'ops')).rejects.toMatchObject({ code: 'NOT_CURRENT' });
  });

  it('is signed by whoever asks, unless the server has the key of the app', async () => {
    const path = '/apps/acme/channels/production/rollback';
    const json = { platform: 'android', runtimeVersion: '1', from: 'r2' };
    const without = await setup();
    await without.publish('r1');
    await without.publish('r2');
    const refused = await without.send('POST', path, { token: without.ci, json });
    expect([refused.status, ((await refused.json()) as { code: string }).code]).toEqual([422, 'SIGNATURE_REQUIRED']);
    await expect(without.publisher({ signer: createSigner(otherKeys.privateKey) }).rollback(target)).rejects.toMatchObject({ code: 'BAD_SIGNATURE' });

    const held = await setup({ signer: true });
    await held.publish('r1');
    await held.publish('r2');
    const tokenOnly = createPublisher({ url: 'https://updates.acme.test/', appId: 'acme', token: await held.issue('ops', 'acme', ['rollback']), fetch: held.fetch });
    expect((await tokenOnly.rollback(target)).deployment).toMatchObject({ releaseId: 'r1', by: 'ops' });
  });

  it('refuses a signed rollback older than what is current, or without its files', async () => {
    const server = await setup({ signer: true });
    await server.publish('r1');
    await server.publish('r2');
    await expect(server.service.rollback(fullTarget, { from: 'r2', manifest: { createdAt: 5, signature: 'x' } }, 'x')).rejects.toMatchObject({ code: 'NOT_NEWER' });
    for (const key of server.assets.keys().filter((each) => each.includes('/r1/'))) await server.assets.delete(key);
    await expect(server.service.rollback(fullTarget, { from: 'r2' }, 'x')).rejects.toMatchObject({ code: 'FILES_MISSING' });
  });
});

describe('prune', () => {
  const ids = (server: Setup) => [...new Set(server.assets.keys().map((key) => key.split('/')[2]))];

  it('deletes only what no manifest and no rollback needs', async () => {
    const server = await setup();
    for (const id of ['r1', 'r2', 'r3', 'r4', 'r5']) await server.publish(id);
    await server.publisher().rollback(target, { to: 'r2' }); // current: r2, over r1
    expect(await server.service.prune('acme', { keep: 1 })).toEqual(['r3', 'r4', 'r5'].map((releaseId) => ({ appId: 'acme', channel: 'production', releaseId })));
    expect(ids(server)).toEqual(['r1', 'r2']);
    expect((await server.publisher().rollback(target)).deployment.releaseId).toBe('r1');
    expect(await server.service.prune('acme', { keep: 5 })).toEqual([]);
    await expect(server.service.prune('acme', { keep: 0 })).rejects.toThrow(/keep/);
  });

  it('keeps the ten most recent releases by default', async () => {
    const server = await setup();
    for (let index = 1; index <= 12; index += 1) await server.publish(`r${index}`);
    expect((await server.service.prune('acme')).map(({ releaseId }) => releaseId)).toEqual(['r1', 'r2']);
    expect((await server.service.status(fullTarget)).history).toHaveLength(10);
  });

  it('removes publications that never finished, after a day', async () => {
    const server = await setup();
    const input = { ...fullTarget, releaseId: 'lost', bundle: { sha256: 'a'.repeat(64), size: 1 }, assets: [] };
    await server.service.prepare(input);
    expect(await server.service.prune('acme')).toEqual([]);
    server.clock.now += DAY + 1;
    expect(await server.service.prune('acme')).toEqual([{ appId: 'acme', channel: 'production', releaseId: 'lost' }]);
    await expect(server.service.release(input)).rejects.toMatchObject({ code: 'RELEASE_NOT_FOUND' });
  });

  it('loses to a rollback that got there first', async () => {
    const memory = createMemoryReleaseStore();
    let race: (() => Promise<unknown>) | undefined;
    const releases: ReleaseStore = {
      ...memory,
      async getTimeline(key) {
        const stored = await memory.getTimeline(key);
        const run = race;
        race = undefined;
        await run?.(); // between the read and the write of the cleanup
        return stored;
      },
    };
    const server = await setup({ releases, signer: true });
    for (const id of ['r1', 'r2', 'r3']) await server.publish(id);
    race = () => server.service.rollback(fullTarget, { from: 'r3', to: 'r1' }, 'ops');
    expect((await server.service.prune('acme', { keep: 1 })).map(({ releaseId }) => releaseId)).not.toContain('r1');
    expect(ids(server)).toContain('r1');
    expect((await server.service.status(fullTarget)).current?.releaseId).toBe('r1');
  });

  it('finishes a cleanup that was cut, and lets nobody use the id meanwhile', async () => {
    const server = await setup();
    for (const id of ['r1', 'r2', 'r3']) await server.publish(id);
    const remove = server.assets.delete;
    server.assets.delete = async () => { throw new Error('storage down'); };
    await expect(server.service.prune('acme', { keep: 1 })).rejects.toThrow('storage down');
    server.assets.delete = remove;
    await expect(server.publish('r1')).rejects.toMatchObject({ code: 'RELEASE_BEING_REMOVED' });
    await expect(server.service.activate({ ...fullTarget, releaseId: 'r1' }, { createdAt: 1, signature: '' }, 100, 'x')).rejects.toMatchObject({ code: 'RELEASE_BEING_REMOVED' });
    expect((await server.service.prune('acme', { keep: 1 })).map(({ releaseId }) => releaseId)).toEqual(['r1']);
    expect(ids(server)).toEqual(['r2', 'r3']);
    expect(await server.publish('r1', { bundle: bytes('new content') })).toMatchObject({ published: true });
  });
});

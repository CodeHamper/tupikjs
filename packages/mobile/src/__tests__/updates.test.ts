import { createHash, generateKeyPairSync, sign, verify } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createUpdates, manifestPayload } from '../index.js';
import type { UpdateManifest, UpdatesOptions, UpdateVerifier } from '../index.js';
import { deferred } from './support.js';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
const bundle = new TextEncoder().encode('console.log("v2")');

const verifier: UpdateVerifier = {
  verify: async (payload, signature) => verify(null, payload, publicKey, Buffer.from(signature, 'base64')),
  sha256: async (bytes) => sha256(bytes),
};

function signed(changes: Partial<UpdateManifest> = {}): UpdateManifest {
  const { signature: _none, ...fields } = {
    id: 'u2', channel: 'production', platform: 'android' as const, runtimeVersion: '1', createdAt: 200,
    bundleUrl: 'https://cdn.acme.test/u2.js', size: bundle.byteLength, sha256: sha256(bundle), signature: '', ...changes,
  };
  return { ...fields, signature: sign(null, manifestPayload(fields), privateKey).toString('base64') };
}

function setup(answer: unknown, options: Partial<UpdatesOptions> = {}) {
  const transport = { check: vi.fn(async () => answer), download: vi.fn(async () => bundle) };
  const installer = { install: vi.fn(async () => undefined) };
  const updates = createUpdates({
    endpoint: 'https://updates.acme.test', channel: 'production', platform: 'android', runtimeVersion: '1',
    current: { id: 'u1', createdAt: 100 }, transport, verifier, installer, ...options,
  });
  return { updates, transport, installer };
}

async function available(updates: ReturnType<typeof createUpdates>): Promise<UpdateManifest> {
  const result = await updates.checkForUpdate();
  if (result.status !== 'available') throw new Error(result.status);
  return result.manifest;
}

describe('not configured', () => {
  it('does nothing and says what is missing', async () => {
    const updates = createUpdates({ platform: 'ios', runtimeVersion: '1' });
    expect(updates.enabled).toBe(false);
    const disabled = { status: 'disabled', missing: ['endpoint', 'channel', 'current', 'transport', 'verifier', 'installer'] };
    expect(await updates.checkForUpdate()).toEqual(disabled);
    expect(await updates.applyUpdate(signed())).toEqual(disabled);
  });

  it.each(['endpoint', 'channel', 'current', 'transport', 'verifier', 'installer'] as const)('stays off without %s and calls nothing', async (part) => {
    const { updates, transport, installer } = setup(signed(), { [part]: undefined });
    expect(await updates.checkForUpdate()).toEqual({ status: 'disabled', missing: [part] });
    expect(await updates.applyUpdate(signed())).toMatchObject({ status: 'disabled' });
    expect(transport.check).not.toHaveBeenCalled();
    expect(installer.install).not.toHaveBeenCalled();
  });

  it.each([
    ['no id', { id: '', createdAt: 100 }],
    ['a date of an empty variable', { id: 'u1', createdAt: Number('') }],
    ['a date that is not a number', { id: 'u1', createdAt: Number(undefined) }],
  ])('stays off when the running bundle has %s: any old update would pass as newer', async (_name, current) => {
    const { updates, transport } = setup(signed({ createdAt: 1 }), { current });
    expect(await updates.checkForUpdate()).toEqual({ status: 'disabled', missing: ['current'] });
    expect(transport.check).not.toHaveBeenCalled();
  });

  it('takes an empty endpoint or channel as absent, and refuses one that is not https', () => {
    expect(setup(null, { endpoint: '' }).updates.enabled).toBe(false);
    expect(setup(null, { channel: '' }).updates.enabled).toBe(false);
    expect(() => setup(null, { endpoint: 'http://updates.acme.test' })).toThrow(/https/);
  });
});

describe('checkForUpdate', () => {
  it('finds a signed, newer update for this app', async () => {
    const { updates, transport } = setup(signed());
    expect(await updates.checkForUpdate()).toEqual({ status: 'available', manifest: signed() });
    expect(transport.check).toHaveBeenCalledWith(
      { endpoint: 'https://updates.acme.test', channel: 'production', platform: 'android', runtimeVersion: '1', currentId: 'u1' }, undefined,
    );
  });

  it('is up to date with no answer or with the running update', async () => {
    for (const answer of [null, undefined, signed({ id: 'u1' })]) expect(await setup(answer).updates.checkForUpdate()).toEqual({ status: 'up-to-date' });
  });

  it.each([
    ['a changed field', { ...signed(), bundleUrl: 'https://evil.test/x.js' }, 'bad-signature'],
    ['a signature of nothing', { ...signed(), signature: 'AAAA' }, 'bad-signature'],
    ['another channel', signed({ channel: 'preview' }), 'wrong-target'],
    ['another platform', signed({ platform: 'ios' }), 'wrong-target'],
    ['another runtime', signed({ runtimeVersion: '2' }), 'wrong-target'],
    ['an update as old as the running one', signed({ createdAt: 100 }), 'not-newer'],
    ['an old update sent again', signed({ createdAt: 1 }), 'not-newer'],
    ['a bundle over http', signed({ bundleUrl: 'http://cdn.acme.test/u2.js' }), 'invalid-manifest'],
    ['a bundle over the limit', signed({ size: 60 * 1024 * 1024 }), 'invalid-manifest'],
    ['a size that is not a count', signed({ size: 1.5 }), 'invalid-manifest'],
    ['a digest that is not SHA-256', signed({ sha256: 'abc' }), 'invalid-manifest'],
    ['an unknown platform', signed({ platform: 'web' as 'ios' }), 'invalid-manifest'],
    ['a missing id', signed({ id: '' }), 'invalid-manifest'],
    ['text', 'update', 'invalid-manifest'],
  ])('refuses %s', async (_name, answer, reason) => {
    expect(await setup(answer).updates.checkForUpdate()).toEqual({ status: 'refused', reason });
  });

  it('answers failed when the server cannot be reached', async () => {
    const { updates, transport } = setup(null);
    transport.check.mockRejectedValueOnce(new TypeError('offline'));
    expect(await updates.checkForUpdate()).toEqual({ status: 'failed', error: new TypeError('offline') });
  });

  it('signs each field on its own line, so one cannot pass for another', () => {
    const text = (changes: Partial<UpdateManifest>) => new TextDecoder().decode(manifestPayload(signed(changes)));
    expect(text({}).split('\n')).toHaveLength(9);
    expect(text({ id: 'a"\n"production' }).split('\n')).toHaveLength(9);
  });
});

describe('applyUpdate', () => {
  it('installs the bundle after its size and digest match', async () => {
    const { updates, installer } = setup(signed());
    const manifest = await available(updates);
    expect(Object.isFrozen(manifest)).toBe(true);
    expect(await updates.applyUpdate(manifest)).toEqual({ status: 'applied' });
    expect(installer.install).toHaveBeenCalledWith(manifest, bundle);
  });

  it('refuses a manifest it did not check, a copy included', async () => {
    const { updates, transport } = setup(signed());
    const manifest = await available(updates);
    expect(await updates.applyUpdate({ ...manifest })).toEqual({ status: 'refused', reason: 'unchecked' });
    expect(transport.download).not.toHaveBeenCalled();
  });

  it.each([['another size', new Uint8Array(3)], ['another content', new Uint8Array(bundle.byteLength)]])('refuses a bundle with %s', async (_name, bytes) => {
    const { updates, transport, installer } = setup(signed());
    transport.download.mockResolvedValueOnce(bytes as typeof bundle);
    expect(await updates.applyUpdate(await available(updates))).toEqual({ status: 'refused', reason: 'bad-bundle' });
    expect(installer.install).not.toHaveBeenCalled();
  });

  it('installs once for two calls, and can try again after a failure', async () => {
    const { updates, transport, installer } = setup(signed());
    const manifest = await available(updates);
    const gate = deferred<typeof bundle>();
    transport.download.mockReturnValueOnce(gate.promise);
    const both = Promise.all([updates.applyUpdate(manifest), updates.applyUpdate(manifest)]);
    gate.reject(new Error('lost'));
    expect(await both).toEqual([1, 2].map(() => ({ status: 'failed', error: new Error('lost') })));
    expect(transport.download).toHaveBeenCalledTimes(1);
    expect(await updates.applyUpdate(manifest)).toEqual({ status: 'applied' });
    expect(installer.install).toHaveBeenCalledTimes(1);
  });

  it('does not install after an abort', async () => {
    const { updates, installer } = setup(signed());
    const result = await updates.applyUpdate(await available(updates), AbortSignal.abort(new Error('left')));
    expect(result).toEqual({ status: 'failed', error: new Error('left') });
    expect(installer.install).not.toHaveBeenCalled();
  });
});

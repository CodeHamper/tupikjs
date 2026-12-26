import type { UpdateManifest } from '@tupik/mobile';
import { fileKey } from './names.js';
import type { Release } from './types.js';

export type UnsignedManifest = Omit<UpdateManifest, 'signature'>;

/**
 * The manifest of a release, before the signature. The server and whoever signs build it with this same function: a
 * manifest is never sent to the server, only its date and its signature.
 */
export function buildManifest(release: Release, id: string, createdAt: number, filesUrl: string): UnsignedManifest {
  const url = (sha256: string): string => `${filesUrl}/${fileKey(release, sha256)}`;
  const fields = {
    id,
    channel: release.channel,
    platform: release.platform,
    runtimeVersion: release.runtimeVersion,
    createdAt,
    bundleUrl: url(release.bundle.sha256),
    size: release.bundle.size,
    sha256: release.bundle.sha256,
  };
  if (release.assets.length === 0) return fields;
  return { ...fields, assets: release.assets.map(({ path, size, sha256 }) => ({ path, url: url(sha256), size, sha256 })) };
}

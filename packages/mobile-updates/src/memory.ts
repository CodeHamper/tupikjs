import { targetKey } from './names.js';
import type { AdoptionRow, AssetStore, InstallRecord, Release, ReleaseKey, ReleaseStore, StoredTimeline } from './types.js';

const releaseKey = ({ appId, channel, releaseId }: ReleaseKey): string => [appId, channel, releaseId].join('/');

/** For tests and local work: everything goes away with the process. */
export function createMemoryReleaseStore(): ReleaseStore {
  const releases = new Map<string, Release>();
  const timelines = new Map<string, StoredTimeline>();
  const installs = new Map<string, InstallRecord>();
  return {
    async createRelease(release) {
      if (releases.has(releaseKey(release))) return false;
      releases.set(releaseKey(release), release);
      return true;
    },
    getRelease: async (key) => releases.get(releaseKey(key)),
    listReleases: async (appId) => [...releases.values()].filter((release) => release.appId === appId),
    async deleteRelease(key) {
      releases.delete(releaseKey(key));
    },
    getTimeline: async (target) => timelines.get(targetKey(target)),
    async saveTimeline(target, timeline, expected) {
      const key = targetKey(target);
      if (timelines.get(key)?.revision !== expected) return false;
      timelines.set(key, { timeline, revision: (expected ?? 0) + 1 });
      return true;
    },
    async recordInstall(record) {
      installs.set(`${record.appId}/${record.installation}`, record);
    },
    async adoption(appId, channel, sinceDay) {
      const rows = new Map<string, AdoptionRow>();
      for (const record of installs.values()) {
        if (record.appId !== appId || record.channel !== channel || record.day < sinceDay) continue;
        const { platform, runtimeVersion, releaseId } = record;
        const key = [platform, runtimeVersion, releaseId].join('/');
        rows.set(key, { platform, runtimeVersion, releaseId, installations: (rows.get(key)?.installations ?? 0) + 1 });
      }
      return [...rows.values()].sort((a, b) => b.installations - a.installations || (a.releaseId < b.releaseId ? -1 : 1));
    },
    async deleteInstalls(appId, beforeDay) {
      for (const [key, record] of installs) if (record.appId === appId && record.day < beforeDay) installs.delete(key);
    },
  };
}

/** For tests and local work. `keys` lists what is stored. */
export function createMemoryAssetStore(): AssetStore & { keys(): readonly string[] } {
  const files = new Map<string, Uint8Array<ArrayBuffer>>();
  return {
    async put(key, bytes) {
      files.set(key, bytes.slice());
    },
    async get(key) {
      const bytes = files.get(key);
      return bytes === undefined ? undefined : { size: bytes.byteLength, body: bytes };
    },
    async head(key) {
      const bytes = files.get(key);
      return bytes === undefined ? undefined : { size: bytes.byteLength };
    },
    async delete(key) {
      files.delete(key);
    },
    keys: () => [...files.keys()].sort(),
  };
}

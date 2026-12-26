import { sha256, utf8 } from './crypto.js';
import type { Deployment, Timeline } from './types.js';

/** The current deployment. */
export function headOf(timeline: Timeline | undefined): Deployment | undefined {
  return timeline?.deployments.at(-1);
}

/** The deployment under `deployment`, unless it is gone. */
export function baseOf(timeline: Timeline | undefined, deployment: Deployment | undefined): Deployment | undefined {
  return deployment?.baseId == null ? undefined : timeline?.deployments.find(({ id }) => id === deployment.baseId);
}

/**
 * Where an installation falls for a release, from 0 up to 100. The same pair always gives the same number, so nothing is
 * stored: a device that is in stays in while the percentage grows, and each release picks other devices first.
 */
export async function rolloutPosition(appId: string, releaseId: string, installationId: string): Promise<number> {
  const digest = await sha256(utf8([appId, releaseId, installationId].join('\n')));
  return (new DataView(digest.buffer).getUint32(0) / 2 ** 32) * 100;
}

/** The deployment an installation should run, or `undefined` when it already runs it, or there is none for it. */
export async function selectDeployment(
  appId: string,
  timeline: Timeline | undefined,
  installationId: string | undefined,
  currentId: string | undefined,
): Promise<Deployment | undefined> {
  const head = headOf(timeline);
  if (timeline === undefined || head === undefined) return undefined;
  // Without an id there is no telling whether the device is in, so it waits for the complete rollout.
  const included =
    head.rollout >= 100 || (installationId !== undefined && (await rolloutPosition(appId, head.releaseId, installationId)) < head.rollout);
  const chosen = included ? head : baseOf(timeline, head);
  const running = timeline.deployments.find(({ id }) => id === currentId);
  // The app refuses a manifest older than the one it runs, and needs no second copy of the same files.
  if (chosen === undefined || (running !== undefined && (running.releaseId === chosen.releaseId || running.createdAt >= chosen.createdAt))) {
    return undefined;
  }
  return chosen;
}

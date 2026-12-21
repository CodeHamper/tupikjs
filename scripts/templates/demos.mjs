#!/usr/bin/env node
// `pnpm templates:demos` asks every public demo listed in templates.mjs for a 2xx answer. It is opt-in: it needs the
// network, so it is not part of `pnpm test` or CI. A template whose demo does not answer loses its `demo` entry,
// which removes the "Live preview" link from its README, the index and the marketplace card.

import { pathToFileURL } from 'node:url';
import { TEMPLATES } from './templates.mjs';

const TIMEOUT_MS = 15_000;

/**
 * Requests each template's demo once. `fetchImpl` is injected so the tests never reach the network.
 * @param {ReadonlyArray<{slug: string, demo?: string | null}>} specs
 * @param {(url: string, init: { signal: AbortSignal, redirect: 'follow' }) => Promise<Response>} fetchImpl
 */
export async function checkDemos(specs, fetchImpl = fetch) {
  const results = [];
  for (const spec of specs) {
    if (!spec.demo) continue;
    try {
      const response = await fetchImpl(spec.demo, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'follow' });
      await response.body?.cancel();
      results.push({ slug: spec.slug, url: spec.demo, ok: response.status >= 200 && response.status < 300, status: response.status, error: null });
    } catch (error) {
      results.push({ slug: spec.slug, url: spec.demo, ok: false, status: null, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return results;
}

/** One line per demo that did not answer 2xx, saying what to change. */
export function demoProblems(results) {
  return results
    .filter((item) => !item.ok)
    .map((item) => {
      const cause = item.status === null ? `could not be reached (${item.error})` : `answered ${item.status}, expected 2xx`;
      return `${item.slug}: ${item.url} ${cause}. Remove the demo field in scripts/templates/templates.mjs and run pnpm templates:sync.`;
    });
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = await checkDemos(TEMPLATES);
  for (const item of results) console.log(`${item.ok ? 'ok  ' : 'FAIL'} ${item.slug} ${item.url} ${item.status ?? item.error}`);
  const problems = demoProblems(results);
  for (const problem of problems) console.error(`templates: ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
  else console.log(`templates: ${results.length} demo(s) answer 2xx`);
}

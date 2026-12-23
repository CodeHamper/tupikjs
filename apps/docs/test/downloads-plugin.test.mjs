import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { resolveConfig } from 'vite';
import { downloadsPlugin } from '../scripts/downloads-plugin.mjs';
import { prebuildDownloads } from '../scripts/prebuild-downloads.mjs';

/** Resolves a Vite config holding only the plugin and returns the collector processes it would start. */
async function collectorRuns({ env, command = 'build', resolutions = 1 }) {
  const runs = [];
  const scope = {};
  const collect = () =>
    prebuildDownloads({
      env,
      run: (...args) => {
        runs.push(args);
        return { status: 0, error: undefined };
      },
      write: () => {},
    });
  for (let index = 0; index < resolutions; index += 1) {
    // A new instance each time, like Vite reloading the config file for each environment.
    const plugins = [downloadsPlugin({ collect, scope })];
    await resolveConfig({ configFile: false, logLevel: 'silent', plugins }, command);
  }
  return runs.length;
}

test('vite build collects the downloads with CF_PAGES=1 or TUPIK_FETCH_DOWNLOADS=1', async () => {
  assert.equal(await collectorRuns({ env: { CF_PAGES: '1' } }), 1);
  assert.equal(await collectorRuns({ env: { TUPIK_FETCH_DOWNLOADS: '1' } }), 1);
});

test('a local or CI build does not collect', async () => {
  assert.equal(await collectorRuns({ env: {} }), 0);
  assert.equal(await collectorRuns({ env: { CI: 'true' } }), 0);
});

test('the dev server does not collect', async () => {
  assert.equal(await collectorRuns({ env: { CF_PAGES: '1' }, command: 'serve' }), 0);
});

test('resolving the config again for each environment collects once', async () => {
  assert.equal(await collectorRuns({ env: { CF_PAGES: '1' }, resolutions: 3 }), 1);
});

test('turbo passes the switches to the site build and never replays a cached one', async () => {
  const turbo = JSON.parse(await readFile(new URL('../turbo.json', import.meta.url), 'utf8'));
  assert.deepEqual([...turbo.tasks.build.passThroughEnv].sort(), ['CF_PAGES', 'TUPIK_FETCH_DOWNLOADS']);
  assert.equal(turbo.tasks.build.cache, false);
});

test('vite.config.ts registers the plugin', async () => {
  const config = await readFile(new URL('../vite.config.ts', import.meta.url), 'utf8');
  assert.match(config, /plugins: \[downloadsPlugin\(\), /);
});

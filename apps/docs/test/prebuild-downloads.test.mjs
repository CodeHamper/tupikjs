import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FETCH_SCRIPT, FETCH_TIMEOUT_MS, prebuildDownloads, shouldFetchDownloads } from '../scripts/prebuild-downloads.mjs';

const okRun = () => ({ status: 0, error: undefined });

test('shouldFetchDownloads liga só com CF_PAGES=1 ou TUPIK_FETCH_DOWNLOADS=1', () => {
  assert.equal(shouldFetchDownloads({}), false);
  assert.equal(shouldFetchDownloads({ CI: 'true' }), false);
  assert.equal(shouldFetchDownloads({ CF_PAGES: '1' }), true);
  assert.equal(shouldFetchDownloads({ TUPIK_FETCH_DOWNLOADS: '1' }), true);
  assert.equal(shouldFetchDownloads({ CF_PAGES: '0' }), false);
  assert.equal(shouldFetchDownloads({ TUPIK_FETCH_DOWNLOADS: 'true' }), false);
});

test('no CI e no build local normal não roda a coleta nem toca a rede', () => {
  const calls = [];
  const messages = [];
  const ran = prebuildDownloads({
    env: { CI: 'true' },
    run: (...args) => calls.push(args),
    write: (text) => messages.push(text),
  });
  assert.equal(ran, false);
  assert.deepEqual(calls, []);
  assert.match(messages.join(''), /npm downloads: not collected/);
});

test('no Cloudflare Pages roda o fetch-downloads com teto de tempo e stdio herdado', () => {
  const calls = [];
  const ran = prebuildDownloads({
    env: { CF_PAGES: '1' },
    run: (cmd, args, opts) => {
      calls.push({ cmd, args, opts });
      return okRun();
    },
  });
  assert.equal(ran, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].args[0], FETCH_SCRIPT);
  assert.equal(calls[0].opts.timeout, FETCH_TIMEOUT_MS);
  assert.equal(calls[0].opts.stdio, 'inherit');
});

test('falha do fetch (exit != 0) avisa e não lança', () => {
  const messages = [];
  const ran = prebuildDownloads({
    env: { TUPIK_FETCH_DOWNLOADS: '1' },
    run: () => ({ status: 1, error: undefined }),
    write: (text) => messages.push(text),
  });
  assert.equal(ran, false);
  assert.match(messages.join(''), /warning: npm downloads not updated \(exit 1\)/);
});

test('timeout do fetch avisa e não lança', () => {
  const messages = [];
  const ran = prebuildDownloads({
    env: { CF_PAGES: '1' },
    timeoutMs: 1000,
    run: () => ({ status: null, error: Object.assign(new Error('spawnSync ETIMEDOUT'), { code: 'ETIMEDOUT' }) }),
    write: (text) => messages.push(text),
  });
  assert.equal(ran, false);
  assert.match(messages.join(''), /timeout after 1000 ms/);
});

test('erro ao iniciar o processo avisa e não lança', () => {
  const messages = [];
  const ran = prebuildDownloads({
    env: { CF_PAGES: '1' },
    run: () => ({ status: null, error: new Error('spawn EACCES') }),
    write: (text) => messages.push(text),
  });
  assert.equal(ran, false);
  assert.match(messages.join(''), /spawn EACCES/);
});

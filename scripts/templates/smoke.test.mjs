// Unit tests of the template smoke (no template is started): the cases must pass on the responses of the API
// templates and fail when any of them changes.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, describe, it } from 'node:test';
import { CASES, runCases, waitForServer } from './smoke.mjs';

/** The responses of the api-bun template, with `override(path, method)` able to replace one of them. */
function templateServer(override = () => undefined) {
  return createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
      res.end(JSON.stringify(body));
    };
    const replaced = override(url.pathname, req.method);
    if (replaced) return send(...replaced);
    if (url.pathname === '/' && req.method !== 'GET') return send(405, { code: 'METHOD_NOT_ALLOWED' }, { allow: 'GET, HEAD, OPTIONS' });
    if (url.pathname === '/') return send(200, { message: 'Hello from Tupik on Bun' });
    if (url.pathname.startsWith('/hello/')) return send(200, { hello: decodeURIComponent(url.pathname.slice(7)) });
    if (url.pathname === '/me') return send(401, { status: 401, title: 'Unauthorized', code: 'UNAUTHORIZED' });
    return send(404, { code: 'NOT_FOUND', message: 'Route not found' });
  });
}

async function listen(server) {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  return `http://127.0.0.1:${address.port}`;
}

describe('template smoke', () => {
  const servers = [];
  const start = async (override) => {
    const server = templateServer(override);
    servers.push(server);
    return listen(server);
  };
  after(() => {
    for (const server of servers) server.close();
  });

  it('passes every case on the template responses', async () => {
    const results = await runCases('bun', await start());
    assert.deepEqual(results, CASES.map((item) => ({ runtime: 'bun', case: item.id, ok: true })));
  });

  it('checks the runtime name in the GET / message', async () => {
    const [root] = await runCases('workers', await start());
    assert.equal(root.ok, false);
    assert.match(root.detail, /body\.message is "Hello from Tupik on Bun", expected "Hello from Tupik on Cloudflare Workers"/);
  });

  const breaks = [
    ['not-found', (path) => (path === '/no-such-route' ? [200, { code: 'NOT_FOUND' }] : undefined), /status 200, expected 404/],
    ['param', (path) => (path === '/hello/tupik' ? [200, { hello: 'TUPIK' }] : undefined), /body\.hello is "TUPIK"/],
    ['param-encoded', (path) => (path === '/hello/caf%C3%A9' ? [200, { hello: 'caf%C3%A9' }] : undefined), /body\.hello/],
    ['method-not-allowed', (path, method) => (method === 'POST' ? [405, { code: 'METHOD_NOT_ALLOWED' }] : undefined), /allow ""/],
    ['unauthenticated', (path) => (path === '/me' ? [200, { id: 'x' }] : undefined), /status 200, expected 401/],
  ];
  for (const [id, override, detail] of breaks) {
    it(`fails ${id} when its response changes, and only that case`, async () => {
      const results = await runCases('bun', await start(override));
      const failed = results.filter((result) => !result.ok);
      assert.deepEqual(failed.map((result) => result.case), [id]);
      assert.match(failed[0].detail, detail);
    });
  }

  it('fails a case whose body is not JSON', async () => {
    const server = createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('<html>');
    });
    servers.push(server);
    const [root] = await runCases('bun', await listen(server));
    assert.match(root.detail, /body is not JSON/);
  });

  it('reports a server that never answers', async () => {
    assert.equal(await waitForServer('http://127.0.0.1:9', 300), false);
    const results = await runCases('bun', 'http://127.0.0.1:9');
    assert.ok(results.every((result) => !result.ok && result.detail.startsWith('request failed')));
  });
});

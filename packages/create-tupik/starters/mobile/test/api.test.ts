import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, test } from 'node:test';
import { createTypedClient } from '@tupik/client';
import { createMemoryTokenStore, createSession, createSessionClient, openEventStream } from '@tupik/mobile';
import { serve } from '@tupik/node';
import { app } from '../src/api/app';
import type { Api } from '../src/api/app';

// The session of the app against the API of this project, over HTTP and without a simulator.
const server = serve(app, { port: 0 });
await once(server, 'listening');
after(() => {
  server.closeAllConnections();
  server.close();
});
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const anonymous = createTypedClient<Api>({ baseUrl });

async function signUp(email: string) {
  const password = crypto.randomUUID();
  const account = await anonymous.post('/accounts', { body: { email, password } });
  assert.ok(account.ok);
  const session = createSession({
    baseUrl,
    store: createMemoryTokenStore(),
    refresh: async ({ refreshToken = '' }) => {
      const result = await anonymous.post('/sessions/refresh', { body: { refreshToken } });
      return result.ok ? result.data : null;
    },
  });
  await session.signIn(account.data);
  return { api: createSessionClient<Api>(session), session, password, tokens: account.data };
}

test('a user reads only their own notes', async () => {
  const ana = await signUp('ana@example.com');
  const bia = await signUp('bia@example.com');
  const note = await ana.api.post('/notes', { body: { text: 'milk' } });
  assert.ok(note.ok);
  const own = await ana.api.get('/notes/:id', { params: { id: note.data.id } });
  assert.equal(own.ok && own.data.text, 'milk');
  const other = await bia.api.get('/notes/:id', { params: { id: note.data.id } });
  assert.equal(other.response?.status, 404);
  assert.equal((await anonymous.get('/notes')).response?.status, 401);
});

test('a wrong password and an unknown e-mail get the same answer', async () => {
  const { password } = await signUp('caio@example.com');
  for (const body of [{ email: 'caio@example.com', password: 'another password' }, { email: 'nobody@example.com', password }]) {
    const result = await anonymous.post('/sessions', { body });
    assert.equal(!result.ok && result.kind === 'problem' && result.error.code, 'INVALID_CREDENTIALS');
  }
  assert.ok((await anonymous.post('/sessions', { body: { email: 'CAIO@example.com', password } })).ok);
});

test('a refused access token is renewed, and the old refresh token stops working', async () => {
  const { api, session, tokens } = await signUp('davi@example.com');
  await session.signIn({ ...tokens, accessToken: 'expired' });
  assert.ok((await api.get('/notes')).ok);
  const again = await anonymous.post('/sessions/refresh', { body: { refreshToken: tokens.refreshToken } });
  assert.equal(again.response?.status, 401);
});

test('the limit of sign-ins of an address does not hold back the renewals of the phones behind it', async () => {
  const { tokens } = await signUp('gil@example.com');
  const headers = { 'x-forwarded-for': '203.0.113.7' };
  const signIn = () => anonymous.post('/sessions', { body: { email: 'nobody@example.com', password: 'another password' }, headers });
  for (let attempt = 0; attempt < 10; attempt += 1) assert.equal((await signIn()).response?.status, 401);
  assert.equal((await signIn()).response?.status, 429);
  assert.ok((await anonymous.post('/sessions/refresh', { body: { refreshToken: tokens.refreshToken }, headers })).ok);
});

test('a sign-out ends the session on the server', async () => {
  const { api, session, tokens } = await signUp('eva@example.com');
  assert.ok((await api.delete('/sessions')).ok);
  await session.signOut();
  const result = await anonymous.get('/notes', { headers: { authorization: `Bearer ${tokens.accessToken}` } });
  assert.equal(result.response?.status, 401);
});

test('a new note arrives as an event', async () => {
  const { api, session } = await signUp('fred@example.com');
  let stream: ReturnType<typeof openEventStream> | undefined;
  const id = await new Promise<string>((resolve, reject) => {
    stream = openEventStream(`${baseUrl}/events`, {
      fetch: session.fetch,
      onEvent: (event) => resolve(event.data),
      onError: reject,
      onStatus: (status) => {
        if (status === 'open') void api.post('/notes', { body: { text: 'bread' } });
      },
    });
  });
  stream?.close();
  const notes = await api.get('/notes');
  assert.deepEqual(notes.ok && notes.data.map((note) => note.id), [id]);
});

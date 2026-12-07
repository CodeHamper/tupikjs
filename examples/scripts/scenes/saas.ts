import type { Actor, Scene, SceneRuntime } from '../lib/scene.js';
import { variableOf } from '../lib/scene.js';
import type { Step } from '../lib/step.js';

interface Tab {
  fetch(request: Request): Promise<Response>;
  principal(): { readonly cookies?: Readonly<Record<string, string>> };
}

interface App {
  fetch(request: Request): Promise<Response>;
}

function tabActor(app: App, tab: Tab, origin: string): Actor {
  return {
    kind: 'browser',
    vars: new Map(),
    send(request, options) {
      if (options.csrf) return tab.fetch(request);
      const cookie = Object.entries(tab.principal().cookies ?? {})
        .map(([name, value]) => `${name}=${value}`)
        .join('; ');
      const headers = new Headers(request.headers);
      headers.set('cookie', cookie);
      headers.set('origin', origin);
      return app.fetch(new Request(request, { headers }));
    },
  };
}

export const saas: Scene = {
  name: 'saas-workers-d1',
  module: './test/support/app.ts',
  baseUrl: 'https://app.example.com',
  note: 'cookies and the CSRF token are kept across requests',
  load: async (): Promise<SceneRuntime> => {
    const { createLocalApp, APP_ORIGIN } = await import('../../saas-workers-d1/test/support/app.js');
    const { browser } = await import('../../saas-workers-d1/test/support/browser.js');
    const { PASSWORD } = await import('../../saas-workers-d1/test/support/clinic.js');
    const { app, db } = createLocalApp();
    const anaTab = browser(app);
    const biaTab = browser(app);
    await anaTab.send('GET', '/auth/me');
    await biaTab.send('GET', '/auth/me');

    const actors = { ana: tabActor(app, anaTab, APP_ORIGIN), bia: tabActor(app, biaTab, APP_ORIGIN) };
    const signup = (email: string, name: string, workspace: string): string =>
      JSON.stringify({ email, password: PASSWORD, name, workspace });
    const patient = JSON.stringify({ name: 'Rui', email: 'rui@example.com', diagnosis: 'hypertension' });

    const steps: Step[] = [
      {
        note: 'Ana signs up: Argon2id hash, session cookie and her own workspace',
        method: 'POST',
        path: '/auth/signup',
        as: 'ana',
        headers: { 'content-type': 'application/json' },
        body: signup('ana@clinic.example', 'Ana', 'Acme Clinic'),
        capture: ['userId', 'workspaceId'],
      },
      { setup: async () => { await anaTab.send('GET', '/auth/me'); } },
      { note: 'Signing out ends the session', method: 'POST', path: '/auth/logout', as: 'ana' },
      { setup: async () => { await anaTab.send('GET', '/auth/me'); } },
      {
        note: 'Ana signs in again',
        method: 'POST',
        path: '/auth/login',
        as: 'ana',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'ana@clinic.example', password: PASSWORD }),
      },
      { setup: async () => { await anaTab.send('GET', '/auth/me'); } },
      {
        note: 'Bia signs up and is then added to Ana\'s workspace as a member',
        method: 'POST',
        path: '/auth/signup',
        as: 'bia',
        headers: { 'content-type': 'application/json' },
        body: signup('bia@clinic.example', 'Bia', 'Bia Practice'),
        capture: ['userId'],
      },
      {
        setup: async () => {
          await biaTab.send('GET', '/auth/me');
          const workspaceId = variableOf(actors.ana, 'workspaceId');
          const biaId = variableOf(actors.bia, 'userId');
          await db
            .prepare("INSERT INTO memberships (workspace_id, user_id, role) VALUES (?1, ?2, 'member')")
            .bind(workspaceId, biaId)
            .run();
          actors.bia.vars.set('workspaceId', workspaceId);
        },
      },
      {
        note: 'Ana creates a patient: email is pii, diagnosis is health',
        method: 'POST',
        path: '/patients',
        as: 'ana',
        headers: { 'content-type': 'application/json', 'x-workspace-id': '$workspaceId' },
        body: patient,
        capture: ['id'],
      },
      { setup: async () => { actors.bia.vars.set('id', variableOf(actors.ana, 'id')); } },
      {
        note: 'Ana reads her own patient',
        method: 'GET',
        path: '/patients/$id',
        as: 'ana',
        headers: { 'x-workspace-id': '$workspaceId' },
      },
      {
        note: 'Bia, in the same workspace, asks for Ana\'s patient: 404, not 403 (BOLA)',
        method: 'GET',
        path: '/patients/$id',
        as: 'bia',
        headers: { 'x-workspace-id': '$workspaceId' },
      },
      {
        note: 'A write without the CSRF header is refused',
        method: 'POST',
        path: '/patients',
        as: 'ana',
        csrf: false,
        headers: { 'content-type': 'application/json', 'x-workspace-id': '$workspaceId' },
        body: patient,
      },
    ];

    return { actors, steps };
  },
};

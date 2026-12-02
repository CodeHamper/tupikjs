import { browser } from './browser.js';
import type { Browser } from './browser.js';
import { createLocalApp } from './app.js';

export const PASSWORD = 'correct horse battery staple';

const DOCTORS = [
  { key: 'ana', email: 'ana@clinic.example', workspace: 'Acme Clinic' },
  { key: 'bia', email: 'bia@clinic.example', workspace: 'Bia Practice' },
  { key: 'carl', email: 'carl@other.example', workspace: 'Globex Health' },
] as const;

type DoctorKey = (typeof DOCTORS)[number]['key'];

/**
 * Three signed-up doctors. Ana and Bia both work in Acme (Bia joins it here),
 * Carl only in his own workspace. Every tab starts on the Acme workspace.
 */
export async function clinic() {
  const { app, db } = createLocalApp();
  const tabs = {} as Record<DoctorKey, Browser>;
  const ids = {} as Record<DoctorKey, string>;
  let acme = '';
  for (const doctor of DOCTORS) {
    const tab = browser(app);
    const account = await tab.signUp({ email: doctor.email, password: PASSWORD, name: doctor.key, workspace: doctor.workspace });
    tabs[doctor.key] = tab;
    ids[doctor.key] = account.userId;
    if (doctor.key === 'ana') acme = account.workspaceId;
  }
  await db.prepare("INSERT INTO memberships (workspace_id, user_id, role) VALUES (?1, ?2, 'member')").bind(acme, ids.bia).run();
  for (const tab of Object.values(tabs)) tab.useWorkspace(acme);
  return { app, db, acme, ...tabs };
}

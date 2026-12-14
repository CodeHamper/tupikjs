import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { ACCOUNT, SESSIONS } from '../data/account.js';
import { Layout } from '../components/Layout.js';
import { PageHeader } from '../components/PageHeader.js';
import { Panel } from '../components/Panel.js';
import { AccountDetails } from '../components/account/AccountDetails.js';

// `email` is pii (rendered but auditable); `apiKey` is secret: the schema cuts it before the component sees it.
const AccountProps = classify(
  s.object({ name: s.string(), email: s.string(), plan: s.string(), workspace: s.string(), apiKey: s.string() }),
  { email: 'pii', apiKey: 'secret' },
);

export default definePage({
  access: 'authenticated',
  props: AccountProps,
  // DEMO DATA: replace with your account store. The loader may return `apiKey`; the schema removes it before rendering.
  load: () => ({ name: ACCOUNT.name, email: ACCOUNT.email, plan: ACCOUNT.plan, workspace: ACCOUNT.workspace, apiKey: ACCOUNT.apiKey }),
  title: (account) => 'Account of ' + account.name,
  head: { description: 'Your personal details, your sign-in sessions and your API access.' },
  component: (account) => (
    <Layout current="/account">
      <PageHeader title={`Hello, ${account.name}`} description={`${account.email} · ${account.plan} plan · ${account.workspace}`} />
      <div class="grid gap-6 lg:grid-cols-3">
        <Panel id="details-title" title="Your details" description="Shown to the team and on invoices you send." class="lg:col-span-2">
          <AccountDetails name={account.name} email={account.email} />
        </Panel>
        <Panel id="api-title" title="API access" description="Create a key for scripts and integrations.">
          <div class="stack stack-sm">
            <p class="text-sm text-muted">Your key is shown once, when it is created. Create a new one to replace it, and revoke the old one.</p>
            <button class="btn btn-sm" type="button">
              Create a new key
            </button>
          </div>
        </Panel>
      </div>
      <Panel id="sessions-title" title="Where you are signed in" description="Revoke any session you do not recognize." class="mt-6">
        <ul class="list list-padded">
          {SESSIONS.map((session) => (
            <li class="list-item" key={session.id}>
              <div class="list-item-main">
                <p class="font-semibold text-sm">{session.device}</p>
                <p class="text-sm text-muted">
                  {session.place} · {session.when}
                </p>
              </div>
              {session.current ? <span class="badge badge-success badge-dot">This device</span> : <button class="btn btn-ghost btn-sm" type="button">Revoke</button>}
            </li>
          ))}
        </ul>
      </Panel>
    </Layout>
  ),
});

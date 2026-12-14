import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { AccountPlan } from '../components/AccountPlan.js';
import { AccountProfile } from '../components/AccountProfile.js';
import { AccountSecurity } from '../components/AccountSecurity.js';
import { AppLayout } from '../components/AppLayout.js';

// `email` is pii (rendered, but auditable); `apiKey` is secret: cut before the component sees it.
const AccountProps = classify(
  s.object({
    name: s.string(),
    email: s.string(),
    company: s.string(),
    plan: s.string(),
    renewsOn: s.string(),
    seatsUsed: s.number(),
    seatsTotal: s.number(),
    apiKey: s.string(),
  }),
  { email: 'pii', apiKey: 'secret' },
);

export default definePage({
  access: 'authenticated',
  props: AccountProps,
  // DEMO DATA: replace with your account store. The loader may return `apiKey`; the schema removes it before rendering.
  load: () => ({
    name: 'Ana',
    email: 'ana@example.com',
    company: 'Harbor Coffee',
    plan: 'Growth',
    renewsOn: 'January 9, 2027',
    seatsUsed: 2,
    seatsTotal: 10,
    apiKey: 'DEMO_KEY_NOT_REAL',
  }),
  title: (account) => 'Account of ' + account.name,
  head: { meta: [{ name: 'robots', content: 'noindex' }] },
  component: (account) => (
    <AppLayout current="/account" name={account.name} email={account.email}>
      <div class="page-header">
        <div>
          <h1 class="page-title">Hello, {account.name}</h1>
          <p class="page-description">Your profile, plan and sign-in details in one place.</p>
        </div>
      </div>
      <div class="grid gap-6 lg:grid-cols-3">
        <div class="lg:col-span-2 stack stack-lg">
          <AccountProfile name={account.name} email={account.email} company={account.company} />
          <AccountSecurity />
        </div>
        <AccountPlan plan={account.plan} renewsOn={account.renewsOn} seatsUsed={account.seatsUsed} seatsTotal={account.seatsTotal} />
      </div>
    </AppLayout>
  ),
});

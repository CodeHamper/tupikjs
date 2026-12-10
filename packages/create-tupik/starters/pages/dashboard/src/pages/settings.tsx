import { definePage } from '@tupik/pages';
import { BillingPanel } from '../components/settings/BillingPanel.js';
import { DangerZone } from '../components/settings/DangerZone.js';
import { NotificationsPanel } from '../components/settings/NotificationsPanel.js';
import { ProfilePanel } from '../components/settings/ProfilePanel.js';
import { SecurityPanel } from '../components/settings/SecurityPanel.js';
import { SettingsTabs } from '../components/settings/SettingsTabs.js';
import { Layout } from '../components/Layout.js';
import { PageHeader } from '../components/PageHeader.js';

export default definePage({
  access: 'authenticated',
  title: 'Settings',
  head: { description: 'Profile, notifications, billing and security for your Studio Lume account.' },
  component: () => (
    <Layout current="/settings">
      <PageHeader title="Settings" description="Manage your profile, notifications, billing and security." />
      <div class="grid gap-6 lg:grid-cols-3">
        <div class="lg:col-span-2">
          <SettingsTabs
            panels={{
              profile: <ProfilePanel />,
              notifications: <NotificationsPanel />,
              billing: <BillingPanel />,
              security: <SecurityPanel />,
            }}
          />
        </div>
        <aside class="stack">
          <div class="card card-muted">
            <div class="card-body stack stack-sm">
              <p class="font-semibold text-sm">Plan: Growth</p>
              <p class="text-sm text-muted">Renews on April 4. 3 of 5 seats in use.</p>
              <div class="progress" role="progressbar" aria-valuenow={60} aria-valuemin={0} aria-valuemax={100} aria-label="Seats used" style={{ '--value': '60%' }} />
            </div>
          </div>
          <DangerZone />
        </aside>
      </div>
    </Layout>
  ),
});

import { definePage } from '@tupik/pages';
import { ActivityFeed } from '../components/ActivityFeed.js';
import { PageHeader } from '../components/PageHeader.js';
import { Panel } from '../components/Panel.js';
import { StatCard } from '../components/StatCard.js';
import { Layout } from '../components/Layout.js';
import { CashByWeek } from '../components/overview/CashByWeek.js';
import { DueAlert } from '../components/overview/DueAlert.js';
import { RecentInvoices } from '../components/overview/RecentInvoices.js';
import { WhatsNew } from '../components/overview/WhatsNew.js';
import { Chart } from '../components/Chart.js';
import { ACTIVITY } from '../data/activity.js';
import { MONTHS, OVERVIEW_STATS, REVENUE_SERIES, TRAFFIC_SOURCES } from '../data/reports.js';
import ToastButton from '../islands/ToastButton.js';

export default definePage({
  access: 'authenticated',
  title: 'Overview',
  head: { description: 'Cash received, due invoices and team activity for Studio Lume.' },
  component: () => (
    <Layout current="/">
      <PageHeader
        title="Good morning, Carla"
        description="March so far. Updated 4 minutes ago."
        actions={
          <>
            <ToastButton label="Export CSV" message="CSV export started, it will be in your email shortly" tone="neutral" />
            <a class="btn btn-primary" href="/invoices">
              New invoice
            </a>
          </>
        }
      />
      <DueAlert count={3} />
      <section class="stat-group mb-6" aria-label="Indicators for the month" data-stagger="fade-up">
        {OVERVIEW_STATS.map((stat) => (
          <StatCard key={stat.id} stat={stat} />
        ))}
      </section>
      <div class="grid gap-6 lg:grid-cols-3 mb-6">
        <Panel id="revenue-title" title="Revenue and expenses" description="Last seven months, after fees" class="lg:col-span-2">
          <Chart type="line" label="Revenue and expenses, last seven months" labels={MONTHS} series={REVENUE_SERIES.series} format="currency" legend height={260} />
        </Panel>
        <Panel id="sources-title" title="Payment methods" description="Share of cash received this month">
          <Chart type="donut" label="Payment methods, share of cash received" labels={TRAFFIC_SOURCES.labels} series={[{ name: 'Share', values: TRAFFIC_SOURCES.values }]} legend height={260} />
        </Panel>
      </div>
      <div class="grid gap-6 lg:grid-cols-3 mb-6">
        <Panel id="cash-title" title="Cash in, by week" description="Received after fees" class="lg:col-span-2">
          <CashByWeek />
        </Panel>
        <Panel id="activity-title" title="Recent activity">
          <ActivityFeed entries={ACTIVITY} />
        </Panel>
      </div>
      <div class="grid gap-6 lg:grid-cols-3">
        <Panel id="recent-title" title="Recent invoices" description="Latest five, newest first" flush class="lg:col-span-2" footer={<a class="btn btn-sm" href="/invoices">View all invoices</a>}>
          <RecentInvoices />
        </Panel>
        <Panel id="news-title" title="What's new">
          <WhatsNew />
        </Panel>
      </div>
    </Layout>
  ),
});

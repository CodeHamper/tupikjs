import { definePage } from '@tupik/pages';
import { Chart } from '../components/Chart.js';
import { Gauge } from '../components/Gauge.js';
import { Layout } from '../components/Layout.js';
import { PageHeader } from '../components/PageHeader.js';
import { Panel } from '../components/Panel.js';
import { StatCard } from '../components/StatCard.js';
import { CashByWeek } from '../components/overview/CashByWeek.js';
import { CHANNEL_SERIES, COLLECTION_GOAL, MONTHS, OVERVIEW_STATS, REVENUE_SERIES, TICKET_SERIES, TRAFFIC_SOURCES } from '../data/reports.js';
import ToastButton from '../islands/ToastButton.js';

export default definePage({
  access: 'authenticated',
  title: 'Reports',
  head: { description: 'Revenue, channels, payment methods and collection goals for Studio Lume.' },
  component: () => (
    <Layout current="/reports">
      <PageHeader
        title="Reports"
        description="Year to date, in US dollars. Compare the channels and the payment methods."
        actions={<ToastButton label="Download PDF" message="Report PDF downloaded" tone="neutral" />}
      />
      <section class="stat-group mb-6" aria-label="Key figures" data-stagger="fade-up">
        {OVERVIEW_STATS.map((stat) => (
          <StatCard key={stat.id} stat={stat} />
        ))}
      </section>
      <div class="grid gap-6 lg:grid-cols-2 mb-6">
        <Panel id="rev-title" title="Revenue and expenses" description="Last seven months, filled, with the legend">
          <Chart type="area" label="Revenue and expenses, last seven months" labels={MONTHS} series={REVENUE_SERIES.series} format="currency" legend height={280} />
        </Panel>
        <Panel id="channels-title" title="Channels" description="New customers per channel, stacked">
          <Chart type="area" stacked label="New customers by channel, stacked" labels={MONTHS} series={CHANNEL_SERIES.series} legend height={280} colors="brand accent success" />
        </Panel>
        <Panel id="orders-title" title="Customers by channel" description="Grouped bars, one bar per channel and month">
          <Chart type="bar" label="New customers by channel, grouped" labels={MONTHS} series={CHANNEL_SERIES.series} legend colors="brand accent success" height={280} />
        </Panel>
        <Panel id="cash-title" title="Cash in, by week" description="Horizontal bars, one per week of the month">
          <CashByWeek layout="horizontal" />
        </Panel>
      </div>
      <div class="grid gap-6 lg:grid-cols-3">
        <Panel id="pay-title" title="Payment methods" description="Share of cash received">
          <Chart type="pie" label="Payment methods, share of cash received" labels={TRAFFIC_SOURCES.labels} series={[{ name: 'Share', values: TRAFFIC_SOURCES.values }]} legend height={240} />
        </Panel>
        <Panel id="goal-title" title="Collection goal" description={COLLECTION_GOAL.label}>
          <Gauge label={COLLECTION_GOAL.label} value={COLLECTION_GOAL.value} min={COLLECTION_GOAL.min} max={COLLECTION_GOAL.max} />
          <p class="text-sm text-muted text-center">{COLLECTION_GOAL.value}% of {COLLECTION_GOAL.target}</p>
        </Panel>
        <Panel id="mix-title" title="Average ticket by month" description="Trend of the last seven months">
          <Chart type="line" label="Average ticket by month" labels={MONTHS} series={[{ name: 'Average ticket', values: TICKET_SERIES }]} format="currency" height={240} />
        </Panel>
      </div>
    </Layout>
  ),
});

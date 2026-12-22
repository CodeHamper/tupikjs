import { ACTIVITY } from '../../data/activity.js';
import { OVERVIEW_STATS, COLLECTION_GOAL } from '../../data/reports.js';
import { ActivityFeed } from '../ActivityFeed.js';
import { EmptyState } from '../EmptyState.js';
import { Gauge } from '../Gauge.js';
import { Panel } from '../Panel.js';
import { TableSkeleton } from '../invoices/TableSkeleton.js';
import { StatCard } from '../StatCard.js';
import { SpecialFields } from '../settings/SpecialFields.js';
import { Dropzone } from '../settings/Dropzone.js';

/** table.css, data.css (stat, list, dl, timeline, empty, feed), feedback.css, upload.css, picks.css. */
export function DataShowcase() {
  return (
    <div class="stack stack-lg">
      <Panel id="stats-title" title="Stats" description="data.css: stat-group, stat, stat-label, stat-value, stat-footer, stat-delta with data-trend, and the sparkline element.">
        <div class="stat-group">
          {OVERVIEW_STATS.map((stat) => (
            <StatCard key={stat.id} stat={stat} />
          ))}
        </div>
      </Panel>

      <Panel id="table-title" title="Tables" flush description="table.css: table, table-hover, table-striped, table-compact, table-sticky, table-wrap, num, text-right, toolbar.">
        <div class="table-wrap" tabIndex={0} role="group" aria-label="Example table">
          <table class="table table-striped table-hover table-compact">
            <thead>
              <tr>
                <th scope="col">Customer</th>
                <th scope="col">Status</th>
                <th scope="col" class="text-right">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {ACTIVITY.slice(0, 3).map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.actor}</td>
                  <td>{entry.kind}</td>
                  <td class="text-right num">$1,240.00</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel id="table-loading-title" title="Table while it loads" flush description="feedback.css: skeleton rows with the columns of the real table. For a refresh, cover the rows with loading-overlay instead (see Invoices).">
        <div class="table-wrap">
          <table class="table">
            <caption class="sr-only">Invoices, loading</caption>
            <thead>
              <tr>
                {['Number', 'Customer', 'Due', 'Amount'].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <TableSkeleton columns={4} rows={3} />
          </table>
        </div>
      </Panel>

      <Panel id="lists-title" title="Lists, definitions and timeline" description="data.css and list.css: list, list-interactive, list-item, dl, timeline; progress with a goal gauge.">
        <div class="grid gap-6 md:grid-cols-3">
          <ul class="list list-interactive">
            <li>
              <button class="list-item w-full text-left" type="button">
                <span class="list-item-main">Interactive row</span>
              </button>
            </li>
            <li>
              <button class="list-item w-full text-left" type="button">
                <span class="list-item-main">Another row</span>
              </button>
            </li>
          </ul>
          <dl class="dl">
            <div>
              <dt class="text-subtle">Net</dt>
              <dd class="num">$41,215.00</dd>
            </div>
            <div>
              <dt class="text-subtle">Fees</dt>
              <dd class="num">$1,440.00</dd>
            </div>
          </dl>
          <ol class="timeline">
            <li>
              <time>09:42</time>
              <span>Invoice paid</span>
            </li>
            <li>
              <time>Yesterday</time>
              <span>Reminder sent</span>
            </li>
          </ol>
        </div>
        <div class="mt-6">
          <Gauge label={COLLECTION_GOAL.label} value={COLLECTION_GOAL.value} min={COLLECTION_GOAL.min} max={COLLECTION_GOAL.max} height={140} />
        </div>
      </Panel>

      <Panel id="feed-title" title="Feed" description="data.css: feed, used for the team activity on the overview.">
        <ActivityFeed entries={ACTIVITY.slice(0, 3)} />
      </Panel>

      <Panel id="empty-title" title="Empty states" description="data.css: empty, empty-dashed, empty-icon, empty-title, empty-text.">
        <EmptyState icon="receipt" title="No invoices yet" text="Create your first invoice and send it by link." actions={<a class="btn btn-primary" href="/invoices">Go to invoices</a>} />
      </Panel>

      <Panel id="upload-title" title="Fields and uploads" description="The special fields and the dropzone that the settings page uses, reused here.">
        <SpecialFields />
        <div class="mt-6">
          <Dropzone />
        </div>
      </Panel>
    </div>
  );
}

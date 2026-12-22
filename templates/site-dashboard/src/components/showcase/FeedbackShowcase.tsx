import ToastButton from '../../islands/ToastButton.js';
import { Panel } from '../Panel.js';
import { Icon } from '../Icon.js';

/** alert.css, feedback.css (progress, skeleton, spinner, toast), picks.css progress ring. */
export function FeedbackShowcase() {
  return (
    <div class="stack stack-lg">
      <Panel id="alerts-title" title="Alerts and banners" description="alert.css: alert-info, alert-success, alert-warning, alert-danger with title, body and actions; banner.">
        <div class="stack">
          <div class="alert alert-info" role="status">
            <Icon name="info" />
            <div>
              <p class="alert-title">Bank sync is running</p>
              <p class="alert-body">New transactions appear in about two minutes.</p>
            </div>
          </div>
          <div class="alert alert-success" role="status">
            <Icon name="check-circle" />
            <div>
              <p class="alert-title">Payment received</p>
              <p class="alert-body">Padaria Aurora paid $415.00 for INV-1049.</p>
            </div>
          </div>
          <div class="alert alert-warning" role="status">
            <Icon name="alert-triangle" />
            <div>
              <p class="alert-title">Two invoices need a tax ID</p>
              <div class="alert-actions">
                <a href="/invoices">Review invoices</a>
              </div>
            </div>
          </div>
          <div class="alert alert-danger" role="alert">
            <Icon name="alert-octagon" />
            <div>
              <p class="alert-title">Card declined</p>
              <p class="alert-body">The card ending in 4242 was declined. Update it to keep your plan active.</p>
            </div>
          </div>
          <div class="banner" role="status">
            <p class="text-sm">Scheduled maintenance on Sunday, 02:00 to 03:00 UTC.</p>
          </div>
        </div>
      </Panel>

      <Panel id="toasts-title" title="Toasts" description="ui.js: the tk:toast event with tone neutral, success, info, warning or danger. The buttons below fire it.">
        <div class="cluster">
          <ToastButton label="Success toast" message="Changes saved" tone="success" />
          <ToastButton label="Neutral toast" message="Link copied" tone="neutral" />
          <ToastButton label="Info toast" message="A new version is available" tone="info" />
          <ToastButton label="Warning toast" message="Two invoices are close to the limit" tone="warning" />
          <ToastButton label="Danger toast" message="The export failed, try again" tone="danger" />
        </div>
      </Panel>

      <Panel id="progress-title" title="Progress, skeleton and spinner" description="feedback.css: progress and its tones, skeleton and its variants, spinner; picks.css: progress-ring.">
        <div class="stack">
          <div class="progress" role="progressbar" aria-valuenow={60} aria-valuemin={0} aria-valuemax={100} aria-label="Plan usage: 60%" style={{ '--value': '60%' }} />
          <div class="progress progress-success" role="progressbar" aria-valuenow={90} aria-valuemin={0} aria-valuemax={100} aria-label="Onboarding: 90%" style={{ '--value': '90%' }} />
          <div class="progress progress-warning" role="progressbar" aria-valuenow={35} aria-valuemin={0} aria-valuemax={100} aria-label="Storage: 35%" style={{ '--value': '35%' }} />
          <div class="progress progress-danger" role="progressbar" aria-valuenow={95} aria-valuemin={0} aria-valuemax={100} aria-label="Quota: 95%" style={{ '--value': '95%' }} />
          <div class="cluster" style={{ '--gap': '1.5rem' }}>
            <div class="progress-ring" role="progressbar" aria-valuenow={72} aria-valuemin={0} aria-valuemax={100} aria-label="Goal: 72%" style={{ '--value': '72%' }} />
            <div class="progress-ring progress-ring-lg" role="progressbar" aria-valuenow={40} aria-valuemin={0} aria-valuemax={100} aria-label="Setup: 40%" style={{ '--value': '40%' }} />
            <span class="spinner" aria-hidden="true" />
            <span class="spinner spinner-lg" aria-hidden="true" />
          </div>
          <div class="stack stack-sm" role="group" aria-busy="true" aria-label="Loading the report">
            <span class="skeleton skeleton-text" />
            <span class="skeleton skeleton-text w-full" />
            <span class="skeleton skeleton-circle" />
          </div>
        </div>
      </Panel>
    </div>
  );
}

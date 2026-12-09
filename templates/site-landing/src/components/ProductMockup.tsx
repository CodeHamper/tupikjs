import { MOCKUP_BARS, MOCKUP_STATS } from '../data/mockup.js';

/** A framed preview of the dashboard: two stat tiles and a bar chart drawn with the bars of @tupik/ui. */
export function ProductMockup() {
  return (
    <div class="screenshot" role="img" aria-label="Preview of the team dashboard" data-motion="fade-up" data-motion-delay="150">
      <div>
        <div class="browser-bar">
          <i />
          <i />
          <i />
        </div>
        <div class="p-5 stack">
          <div class="stat-group">
            {MOCKUP_STATS.map((stat) => (
              <div class="stat" key={stat.label}>
                <span class="stat-label">{stat.label}</span>
                <span class="stat-value">{stat.value}</span>
                <span class="stat-footer">
                  {stat.delta === undefined ? null : <span class="stat-delta" data-trend={stat.delta.trend}>{stat.delta.value}</span>}
                  {stat.note}
                </span>
              </div>
            ))}
          </div>
          <div class="card card-compact">
            <div class="card-body">
              <p class="text-sm font-semibold">Tasks completed, last 8 weeks</p>
              <div class="bars mt-4" style={{ '--h': '9rem' }}>
                {MOCKUP_BARS.map((bar) => (
                  <span key={bar.label} style={{ '--v': String(bar.value) }} data-label={bar.label} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

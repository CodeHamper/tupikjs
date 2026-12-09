import type { Stat } from '../data/reports.js';

/** One indicator of a `stat-group`, with its trend and a sparkline of the last points. */
export function StatCard({ stat }: { readonly stat: Stat }) {
  const tone = stat.goodWhenDown && stat.trend === 'down' ? 'good' : undefined;
  return (
    <div class="stat" data-motion="fade-up">
      <span class="stat-label">{stat.label}</span>
      <span class="stat-value">{stat.value}</span>
      <span class="stat-footer">
        <span class="stat-delta" data-trend={stat.trend} data-tone={tone}>
          {stat.delta}
        </span>
        <span class="text-subtle"> vs. last month</span>
      </span>
      <tk-sparkline label={`${stat.label}, last seven periods`} values={stat.spark.join(',')} />
    </div>
  );
}

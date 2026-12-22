import { CASH_IN_BY_WEEK } from '../../data/reports.js';
import { Chart } from '../Chart.js';

/** Bar chart of cash received per week of the month, in US dollars. */
export function CashByWeek({ layout = 'vertical' }: { readonly layout?: 'vertical' | 'horizontal' }) {
  return (
    <Chart
      type="bar"
      label="Cash in, by week"
      labels={CASH_IN_BY_WEEK.labels}
      series={[{ name: 'Cash in', values: CASH_IN_BY_WEEK.values }]}
      format="currency"
      layout={layout}
      height={layout === 'vertical' ? 340 : 240}
    />
  );
}

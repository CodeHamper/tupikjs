interface ChartSeries {
  readonly name: string;
  readonly values: readonly number[];
}

interface ChartProps {
  readonly type: 'line' | 'area' | 'bar' | 'donut' | 'pie';
  readonly label: string;
  /** First column of the data table: the x labels, or the slice names of a donut or pie. */
  readonly labels: readonly string[];
  readonly series: readonly ChartSeries[];
  readonly format?: 'number' | 'compact' | 'currency' | 'percent';
  readonly legend?: boolean;
  readonly stacked?: boolean;
  readonly layout?: 'vertical' | 'horizontal';
  readonly height?: number;
  /** Palette names in series order: brand, accent, success, warning, danger, info, neutral. */
  readonly colors?: string;
}

/**
 * A @tupik/ui-charts chart. The data table is rendered as the source of the chart (the element hides it visually
 * and keeps it for screen readers and for copying), so the numbers stay readable without JavaScript.
 */
export function Chart({ type, label, labels, series, format = 'number', legend, stacked, layout, height, colors }: ChartProps) {
  const currency = format === 'currency';
  return (
    <tk-chart type={type} label={label} format={format} currency={currency ? 'USD' : undefined} legend={legend || undefined} stacked={stacked || undefined} layout={layout} height={height} colors={colors}>
      <table>
        <thead>
          <tr>
            <th scope="col">Period</th>
            {series.map((item) => (
              <th scope="col" key={item.name}>
                {item.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((text, index) => (
            <tr key={text}>
              <td>{text}</td>
              {series.map((item) => (
                <td key={item.name}>{item.values[index] ?? 0}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </tk-chart>
  );
}

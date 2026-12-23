import type { Localized } from '@site-data/i18n';
import { scaleMax, sharePercent, type BarRow } from '../../lib/benchmark-charts.js';
import { T } from '../shell/T.js';

export type Direction = 'lower' | 'higher';

export interface BarChartRow extends BarRow {
  readonly id: string;
  readonly label: Localized;
  readonly text: Localized;
  /** A second line under the value: the range of the repetitions, the latency. */
  readonly detail?: Localized;
  readonly highlight?: boolean;
}

export interface BarChartProps {
  readonly id: string;
  readonly title: Localized;
  readonly direction: Direction;
  readonly rows: readonly BarChartRow[];
  /** End of the scale when it is not the highest value drawn, such as a limit. */
  readonly max?: number;
}

/** Which way the metric improves, in words: the arrow is decoration. */
export function DirectionTag({ direction }: { readonly direction: Direction }) {
  return (
    <span class="bench-direction" data-direction={direction}>
      <span aria-hidden="true">{direction === 'lower' ? '↓ ' : '↑ '}</span>
      {direction === 'lower' ? <T en="lower is better" pt="menor é melhor" /> : <T en="higher is better" pt="maior é melhor" />}
    </span>
  );
}

/** Horizontal bars from zero. The value of every bar is text next to it, so the drawing is hidden from assistive technology. */
export function BarChart({ id, title, direction, rows, max = scaleMax(rows) }: BarChartProps) {
  return (
    <div class="bench-chart" data-chart={id}>
      <h3 class="bench-chart__title" id={`chart-${id}`}>
        <T en={title.en} pt={title.pt} /> <DirectionTag direction={direction} />
      </h3>
      <ul class="bench-chart__rows" aria-labelledby={`chart-${id}`}>
        {rows.map((row) => (
          <li class="bench-chart__row" data-row={row.id} data-highlight={row.highlight ? 'true' : undefined} key={row.id}>
            <span class="bench-chart__label">
              <T en={row.label.en} pt={row.label.pt} />
            </span>
            <span class="bench-chart__track" aria-hidden="true">
              <span class="bench-chart__fill" style={`--bar: ${sharePercent(row.value, max)}%`} />
            </span>
            {row.range === undefined ? null : (
              <span class="bench-chart__range-track" aria-hidden="true">
                <span class="bench-chart__range" style={`--from: ${sharePercent(row.range.min, max)}%; --to: ${sharePercent(row.range.max, max)}%`} />
              </span>
            )}
            <span class="bench-chart__value">
              <strong>
                <T en={row.text.en} pt={row.text.pt} />
              </strong>
              {row.detail === undefined ? null : (
                <span class="bench-chart__detail">
                  <T en={row.detail.en} pt={row.detail.pt} />
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

import type { ComponentChildren } from 'preact';
import { l, type Localized } from '@site-data/i18n';
import { scaleMax, sharePercent, type AxisScale, type BarRow } from '../../lib/benchmark-charts.js';
import { T } from '../shell/T.js';

export type Direction = 'lower' | 'higher';

/** A part of a bar, in the unit of the bar. The parts are drawn in order and named in a list under it. */
export interface BarSegment {
  readonly id: string;
  readonly label: Localized;
  readonly value: number;
  readonly text: Localized;
}

export interface BarChartRow extends BarRow {
  readonly id: string;
  readonly label: Localized;
  readonly text: Localized;
  /** A second line under the value: the range of the repetitions, the latency. */
  readonly detail?: Localized;
  /** How the row compares with the reference row, already written: `3.6× the time`. */
  readonly ratio?: Localized;
  readonly segments?: readonly BarSegment[];
  readonly highlight?: boolean;
}

export interface BarChartProps {
  readonly id: string;
  readonly title: Localized;
  readonly direction: Direction;
  readonly rows: readonly BarChartRow[];
  /** End of the scale when it is not the highest value drawn, such as a limit. */
  readonly max?: number;
  /** Marks under the bars. The scale of the axis is the scale of the bars. */
  readonly axis?: AxisProps;
  readonly wide?: boolean;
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

export interface AxisProps {
  readonly scale: AxisScale;
  readonly format: (value: number) => Localized;
  /** A word under a mark that means something, such as a limit. */
  readonly notes?: Readonly<Record<number, Localized>>;
}

/** The marks of the scale. Every value is written in its row, so the axis is hidden from assistive technology. */
export function Axis({ scale, format, notes = {} }: AxisProps) {
  return (
    <div class="bench-axis" aria-hidden="true">
      {scale.ticks.map((tick) => {
        const label = format(tick.value);
        const note = notes[tick.value];
        return (
          <span class="bench-axis__tick" style={`--at: ${tick.at}%`} data-note={note === undefined ? undefined : ''} key={tick.value}>
            <T en={label.en} pt={label.pt} />
            {note === undefined ? null : (
              <span class="bench-axis__note">
                <T en={note.en} pt={note.pt} />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

/** The number of a row, then how it compares and the range behind it. `run` names the build it belongs to. */
export function RowValue({ row, run }: { readonly row: Pick<BarChartRow, 'text' | 'ratio' | 'detail'>; readonly run?: string }) {
  return (
    <span class="bench-chart__value" data-run={run}>
      <strong>
        <T en={row.text.en} pt={row.text.pt} />
      </strong>
      {row.ratio === undefined ? null : (
        <span class="bench-chart__ratio">
          <T en={row.ratio.en} pt={row.ratio.pt} />
        </span>
      )}
      {row.detail === undefined ? null : (
        <span class="bench-chart__detail">
          <T en={row.detail.en} pt={row.detail.pt} />
        </span>
      )}
    </span>
  );
}

/** One row: label, value, then the drawing, in reading order. */
export function Row({ row, index, value, children }: { readonly row: Pick<BarChartRow, 'id' | 'label' | 'highlight'>; readonly index: number; readonly value: ComponentChildren; readonly children: ComponentChildren }) {
  return (
    <li class="bench-chart__row" data-row={row.id} data-highlight={row.highlight ? 'true' : undefined} style={`--i: ${index}`}>
      <span class="bench-chart__label">
        <T en={row.label.en} pt={row.label.pt} />
      </span>
      {value}
      {children}
    </li>
  );
}

function Segments({ segments, share }: { readonly segments: readonly BarSegment[]; readonly share: number }) {
  return (
    <>
      <span class="bench-chart__track" aria-hidden="true">
        <span class="bench-chart__stack" style={`--bar: ${share}%`}>
          <span class="bench-chart__parts">
            {segments.map((segment) => (
              <span class="bench-chart__part" data-part={segment.id} style={`--grow: ${segment.value}`} key={segment.id} />
            ))}
          </span>
        </span>
      </span>
      <span class="bench-chart__legend">
        {segments.map((segment) => (
          <span class="bench-chart__legend-item" key={segment.id}>
            <span class="bench-chart__part" data-part={segment.id} aria-hidden="true" />
            <T en={`${segment.label.en} ${segment.text.en}`} pt={`${segment.label.pt} ${segment.text.pt}`} />
          </span>
        ))}
      </span>
    </>
  );
}

/** Text of the row the others are compared with. */
export const REFERENCE = l('baseline', 'referência');

/** Horizontal bars from zero. The value of every bar is text next to it, so the drawing is hidden from assistive technology. */
export function BarChart({ id, title, direction, rows, axis, max = axis?.scale.max ?? scaleMax(rows), wide = false }: BarChartProps) {
  return (
    <div class={wide ? 'bench-chart bench-chart--wide' : 'bench-chart'} data-chart={id} data-reveal>
      <h3 class="bench-chart__title" id={`chart-${id}`}>
        <T en={title.en} pt={title.pt} /> <DirectionTag direction={direction} />
      </h3>
      <ul class="bench-chart__rows" aria-labelledby={`chart-${id}`}>
        {rows.map((row, index) => (
          <Row row={row} index={index} value={<RowValue row={row} />} key={row.id}>
            {row.segments === undefined ? (
              <span class="bench-chart__track" aria-hidden="true">
                <span class="bench-chart__fill" style={`--bar: ${sharePercent(row.value, max)}%`} />
              </span>
            ) : (
              <Segments segments={row.segments} share={sharePercent(row.value, max)} />
            )}
          </Row>
        ))}
      </ul>
      {axis === undefined ? null : <Axis {...axis} />}
    </div>
  );
}

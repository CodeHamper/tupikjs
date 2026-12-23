import type { Localized } from '@site-data/i18n';
import { sharePercent, type AxisScale } from '../../lib/benchmark-charts.js';
import { T } from '../shell/T.js';
import { Axis, DirectionTag, Row, RowValue, type BarChartRow } from './BarChart.js';

export interface RaceRun {
  readonly id: 'cold' | 'cached';
  readonly label: Localized;
  readonly rows: readonly BarChartRow[];
}

export interface BuildRaceProps {
  readonly title: Localized;
  readonly runs: readonly [RaceRun, RaceRun];
  /** One scale for both runs, so switching between them is a comparison too. */
  readonly scale: AxisScale;
  readonly format: (value: number) => Localized;
}

/**
 * The build times on one time axis. The two radios choose the build with CSS alone, so the chart works without
 * JavaScript. The replay button is added by BENCHMARK_MOTION_SCRIPT: each bar then grows for exactly the time its build took.
 */
export function BuildRace({ title, runs, scale, format }: BuildRaceProps) {
  const [first] = runs;
  return (
    <div class="bench-chart bench-chart--wide bench-race" data-chart="race" data-race data-reveal>
      <h3 class="bench-chart__title" id="chart-race">
        <T en={title.en} pt={title.pt} /> <DirectionTag direction="lower" />
      </h3>
      <div class="bench-race__controls">
        <fieldset class="bench-switch">
          <legend class="visually-hidden">
            <T en="Build shown in the chart" pt="Build mostrado no gráfico" />
          </legend>
          {runs.map((run) => (
            <label class="bench-switch__option" key={run.id}>
              <input type="radio" name="build-run" value={run.id} checked={run.id === first.id} />
              <span>
                <T en={run.label.en} pt={run.label.pt} />
              </span>
            </label>
          ))}
        </fieldset>
        <button class="bench-replay" type="button" data-race-play data-pagefind-ignore hidden>
          <svg class="bench-replay__icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
            <path class="bench-replay__play" d="M4 2.5v11l9-5.5z" />
            <path class="bench-replay__stop" d="M3.5 3.5h9v9h-9z" />
          </svg>
          <span class="bench-replay__idle">
            <T en="Replay in real time" pt="Rever em tempo real" />
          </span>
          <span class="bench-replay__busy">
            <T en="Stop" pt="Parar" />
          </span>
          <span class="bench-replay__clock" data-race-clock aria-hidden="true" />
        </button>
      </div>
      <ul class="bench-chart__rows" aria-labelledby="chart-race">
        {first.rows.map((row, index) => {
          const values = runs.map((run) => ({ run: run.id, row: run.rows[index] ?? row }));
          const style = values.map((entry) => `--${entry.run}: ${sharePercent(entry.row.value, scale.max)}%`).join('; ');
          const times = Object.fromEntries(values.map((entry) => [`data-${entry.run}`, entry.row.value]));
          return (
            <Row row={row} index={index} value={values.map((entry) => <RowValue row={entry.row} run={entry.run} key={entry.run} />)} key={row.id}>
              <span class="bench-chart__track" aria-hidden="true">
                <span class="bench-chart__fill" style={style} {...times} />
              </span>
            </Row>
          );
        })}
      </ul>
      <Axis scale={scale} format={format} />
    </div>
  );
}

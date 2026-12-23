// Arithmetic of the /benchmarks/ page: bar geometry, comparisons and the note about the version measured. Kept apart
// from the components so every published ratio has a unit test. Nothing here rounds in favour of a result.

/** Lowest and highest value of the repetitions of one measurement. */
export interface MeasuredRange {
  readonly min: number;
  readonly max: number;
}

function assertMeasurement(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${name} is not a measurement: ${value}`);
}

/** Share of a scale that starts at zero and ends at `scaleMax`, as a percentage with one decimal. */
export function sharePercent(value: number, scaleMax: number): number {
  assertMeasurement(value, 'value');
  assertMeasurement(scaleMax, 'scaleMax');
  if (scaleMax === 0) throw new RangeError('a scale needs a maximum above zero');
  if (value > scaleMax) throw new RangeError(`${value} does not fit a scale of ${scaleMax}`);
  return Math.round((value / scaleMax) * 1000) / 10;
}

export interface BarRow {
  readonly value: number;
  readonly range?: MeasuredRange;
}

/** The end of the scale shared by the bars of one chart: the highest value or range drawn. */
export function scaleMax(rows: readonly BarRow[]): number {
  if (rows.length === 0) throw new RangeError('a chart needs at least one row');
  return Math.max(...rows.flatMap(({ value, range }) => (range === undefined ? [value] : [value, range.max])));
}

/** How many times `larger` is `smaller`, cut (never rounded up) to one decimal: 3062 / 774 is 3.9. */
export function timesAsMuch(larger: number, smaller: number): number {
  assertMeasurement(larger, 'larger');
  assertMeasurement(smaller, 'smaller');
  if (smaller === 0) throw new RangeError('nothing can be compared with zero');
  return Math.floor((larger * 10) / smaller) / 10;
}

/** `true` when the numbers come from another version than the current release: the page then says so. */
export const isOutdated = (measuredVersion: string, currentVersion: string): boolean => measuredVersion !== currentVersion;

/** One labelled point of an axis: the value and its place on the scale, in percent. */
export interface AxisTick {
  readonly value: number;
  readonly at: number;
}

export interface AxisScale {
  readonly max: number;
  readonly ticks: readonly AxisTick[];
}

/** The marks of a scale from zero to `max`, one every `step`. `max` has to be a whole number of steps. */
export function axisOf(max: number, step: number): AxisScale {
  assertMeasurement(max, 'max');
  assertMeasurement(step, 'step');
  const count = max / step;
  if (!Number.isInteger(count) || count < 1) throw new RangeError(`${max} is not a whole number of steps of ${step}`);
  return { max, ticks: Array.from({ length: count + 1 }, (_, index) => ({ value: index * step, at: sharePercent(index * step, max) })) };
}

/** A scale from zero that ends on a round number at or above `highest`, with 3 to 6 marks. */
export function roundScale(highest: number): AxisScale {
  assertMeasurement(highest, 'highest');
  if (highest === 0) throw new RangeError('a scale needs a maximum above zero');
  const magnitude = 10 ** Math.floor(Math.log10(highest));
  const step = [0.2, 0.5, 1, 2].map((factor) => factor * magnitude).find((candidate) => highest / candidate <= 5) ?? magnitude * 2;
  return axisOf(Math.ceil(highest / step) * step, step);
}

/** Highest share of `whole` that `part` can be, in percent: rounded up to one decimal, for "under X%". */
export function sharesUnder(part: number, whole: number): number {
  assertMeasurement(part, 'part');
  assertMeasurement(whole, 'whole');
  if (whole === 0) throw new RangeError('nothing can be compared with zero');
  return (Math.floor((part / whole) * 1000) + 1) / 10;
}

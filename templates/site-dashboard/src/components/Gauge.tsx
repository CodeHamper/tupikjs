interface GaugeProps {
  readonly label: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly height?: number;
}

/** A single value on a scale (no table: the value and the label are the data). */
export function Gauge({ label, value, min, max, height = 180 }: GaugeProps) {
  return <tk-chart type="gauge" label={label} value={value} min={min} max={max} height={height} />;
}

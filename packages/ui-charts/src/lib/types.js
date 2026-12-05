// @ts-check
/**
 * Tipos compartilhados. Só JSDoc: nada aqui roda e o build não inclui este arquivo.
 *
 * @typedef {'line' | 'area' | 'bar' | 'donut' | 'pie' | 'gauge' | 'sparkline'} ChartType
 * @typedef {'number' | 'compact' | 'percent' | 'currency'} NumberFormat
 * @typedef {{ name: string, values: (number | null)[] }} Series
 * @typedef {{ labels: string[], series: Series[] }} ChartData
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ index: number, a0: number, a1: number, anchor: Point }} SliceGeometry
 * @typedef {{ x0: number, x1: number, y0: number, y1: number }} PlotBox
 * @typedef {{ kind: 'cartesian', axis: 'x' | 'y', positions: number[], anchors: Point[], markers: (Point | null)[][], plot: PlotBox }} CartesianGeometry
 * @typedef {{ kind: 'radial', cx: number, cy: number, inner: number, outer: number, slices: SliceGeometry[] }} RadialGeometry
 * @typedef {CartesianGeometry | RadialGeometry} Geometry
 */
export {};

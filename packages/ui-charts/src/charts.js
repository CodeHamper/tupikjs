// @ts-check
/** Ponto de entrada de @tupik/ui-charts: registra <tk-chart> e <tk-sparkline>. */
import { TkChart, TkSparkline } from './element/tk-chart.js';

if (typeof customElements !== 'undefined' && typeof HTMLElement !== 'undefined') {
  if (!customElements.get('tk-chart')) customElements.define('tk-chart', TkChart);
  if (!customElements.get('tk-sparkline')) customElements.define('tk-sparkline', TkSparkline);
}

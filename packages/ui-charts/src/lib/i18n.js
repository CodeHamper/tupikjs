// @ts-check
/** Textos fixos do gráfico (inglês e português) e a descrição para leitores de tela. Sem DOM. */

/** @typedef {import('./types.js').ChartType} ChartType */
/** @typedef {import('./types.js').ChartData} ChartData */
/** @typedef {'en' | 'pt'} Lang */
import { totalOf } from './data.js';

const TEXT = {
  en: {
    noData: 'No data',
    noValue: 'no value',
    of: 'of',
    to: 'to',
    kind: { line: 'Line chart', area: 'Area chart', bar: 'Bar chart', donut: 'Donut chart', pie: 'Pie chart', gauge: 'Gauge', sparkline: 'Sparkline' },
    /** @param {number} n */
    points: (n) => (n === 1 ? '1 point' : `${n} points`),
  },
  pt: {
    noData: 'Sem dados',
    noValue: 'sem valor',
    of: 'de',
    to: 'até',
    kind: { line: 'Gráfico de linhas', area: 'Gráfico de área', bar: 'Gráfico de barras', donut: 'Gráfico de rosca', pie: 'Gráfico de pizza', gauge: 'Medidor', sparkline: 'Minigráfico' },
    /** @param {number} n */
    points: (n) => (n === 1 ? '1 ponto' : `${n} pontos`),
  },
};

/**
 * Idioma do documento: 'pt' para qualquer português, senão 'en'.
 * @param {string | null | undefined} lang
 * @returns {Lang}
 */
export function pickLang(lang) {
  return (lang ?? '').toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

/** @param {Lang} lang */
export function noDataText(lang) {
  return TEXT[lang].noData;
}

/** @param {Lang} lang */
export function noValueText(lang) {
  return TEXT[lang].noValue;
}

/**
 * Resumo do gráfico para o atributo aria-label (lido por leitores de tela).
 * @param {{ type: ChartType, data: ChartData, lang: Lang, fmt: (v: number) => string, pctFmt: (v: number) => string, labelFmt: (label: string) => string, max: number }} options
 * @returns {string}
 */
export function describeChart({ type, data, lang, fmt, pctFmt, labelFmt, max }) {
  const t = TEXT[lang];
  if (type === 'gauge') {
    const value = data.series[0]?.values[0];
    return value === null || value === undefined ? t.noData : `${t.kind.gauge}: ${fmt(value)} ${t.of} ${fmt(max)}`;
  }
  if (type === 'donut' || type === 'pie') {
    const values = data.series[0]?.values ?? [];
    const total = totalOf(values);
    if (total <= 0) return t.noData;
    const parts = data.labels
      .map((label, i) => {
        const v = values[i];
        return v === null || v === undefined || v <= 0 ? null : `${labelFmt(label)} ${pctFmt(v / total)}`;
      })
      .filter((part) => part !== null);
    return `${t.kind[type]}: ${parts.join(', ')}.`;
  }
  if (data.labels.length === 0 || data.series.length === 0) return t.noData;
  const kind = t.kind[type];
  const parts = data.series.map((series) => {
    const indices = series.values.flatMap((v, i) => (v === null ? [] : [i]));
    const first = indices[0];
    const last = indices[indices.length - 1];
    if (first === undefined || last === undefined) return `${series.name || kind}: ${t.noData}`;
    const head = series.name ? `${series.name}: ` : '';
    const from = `${fmt(series.values[first] ?? 0)} (${labelFmt(data.labels[first] ?? '')})`;
    const until = `${fmt(series.values[last] ?? 0)} (${labelFmt(data.labels[last] ?? '')})`;
    return `${head}${from} ${t.to} ${until}`;
  });
  return `${kind}, ${t.points(data.labels.length)}. ${parts.join('. ')}.`;
}

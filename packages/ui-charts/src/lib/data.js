// @ts-check
/** Normalização dos dados do gráfico (JSON, tabela, lista de valores). Sem DOM. */

/** @typedef {import('./types.js').ChartData} ChartData */

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Número a partir de texto de tabela. Aceita "1.234,56", "1,234.56", "R$ 120", "45%", "-3" e "(3)" não.
 * Para qualquer caso ambíguo use data-value no <td>.
 * @param {string} text
 * @returns {number | null}
 */
export function parseNumber(text) {
  const raw = text.trim().replace(/−/g, '-');
  if (!/\d/.test(raw)) return null;
  const negative = raw.replace(/[^\d.,-]/g, '').startsWith('-');
  let body = raw.replace(/[^\d.,]/g, '');
  const lastDot = body.lastIndexOf('.');
  const lastComma = body.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    // O separador que aparece por último é o decimal; o outro é de milhar.
    body = lastComma > lastDot ? body.replace(/\./g, '').replace(',', '.') : body.replace(/,/g, '');
  } else if (lastComma >= 0) {
    const decimals = body.length - lastComma - 1;
    body = body.indexOf(',') === lastComma && decimals <= 2 ? body.replace(',', '.') : body.replace(/,/g, '');
  } else if (body.split('.').length > 2) {
    body = body.replace(/\./g, '');
  }
  if (!/\d/.test(body)) return null;
  const n = Number(body);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

/**
 * Soma dos valores positivos (fatias da rosca e da pizza); ignora null, zero e negativos.
 * @param {readonly (number | null | undefined)[]} values
 */
export function totalOf(values) {
  let total = 0;
  for (const value of values) if (value !== null && value !== undefined && value > 0) total += value;
  return total;
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return parseNumber(value);
  return null;
}

/**
 * Tipo de série aceito no campo `type` (JSON) ou em data-type (tabela).
 * @param {unknown} value
 * @returns {import('./types.js').SeriesKind | undefined}
 */
function toSeriesType(value) {
  if (typeof value !== 'string') return undefined;
  const type = value.trim().toLowerCase();
  return type === 'bar' || type === 'line' || type === 'area' ? type : undefined;
}

/**
 * Eixo da série: `right` ou `left`.
 * @param {unknown} value
 * @returns {import('./types.js').SeriesAxis | undefined}
 */
function toSeriesAxis(value) {
  if (typeof value !== 'string') return undefined;
  const axis = value.trim().toLowerCase();
  return axis === 'right' || axis === 'left' ? axis : undefined;
}

/**
 * Estilo tracejado da linha: `dashed` (também true/vazio no atributo) ou `dotted`.
 * @param {unknown} value
 * @returns {import('./types.js').SeriesDash | undefined}
 */
function toSeriesDash(value) {
  if (value === true) return 'dashed';
  if (typeof value !== 'string') return undefined;
  const dash = value.trim().toLowerCase();
  if (dash === '' || dash === 'dashed' || dash === 'dash' || dash === 'true') return 'dashed';
  if (dash === 'dotted' || dash === 'dot') return 'dotted';
  return undefined;
}

/**
 * Aceita { labels, series: [{ name, values }] } ou { labels, values }. Tamanhos diferentes são completados com null.
 * @param {unknown} raw
 * @returns {ChartData}
 */
export function normalizeData(raw) {
  const record = isRecord(raw) ? raw : {};
  const labelList = Array.isArray(record.labels) ? record.labels : [];
  const seriesSource = Array.isArray(record.series)
    ? record.series
    : Array.isArray(record.values)
      ? [{ values: record.values }]
      : [];
  const drafts = seriesSource.map((item) => {
    const fields = isRecord(item) ? item : {};
    const values = Array.isArray(fields.values) ? fields.values.map(toNumber) : [];
    return {
      name: typeof fields.name === 'string' ? fields.name : '',
      values,
      type: toSeriesType(fields.type),
      axis: toSeriesAxis(fields.axis),
      dash: toSeriesDash(fields.dash),
    };
  });
  const count = Math.max(labelList.length, ...drafts.map((draft) => draft.values.length));
  const labels = Array.from({ length: count }, (_, i) => {
    const label = labelList[i];
    return label === undefined || label === null ? String(i + 1) : String(label);
  });
  const series = drafts.map((draft) => {
    /** @type {import('./types.js').Series} */
    const out = {
      name: draft.name,
      values: Array.from({ length: count }, (_, i) => draft.values[i] ?? null),
    };
    if (draft.type !== undefined) out.type = draft.type;
    if (draft.axis !== undefined) out.axis = draft.axis;
    if (draft.dash !== undefined) out.dash = draft.dash;
    return out;
  });
  return { labels, series };
}

/**
 * Lista "3, 5, 8" ou "3 5 8" (atributo values): uma série, rótulos 1..n.
 * @param {string} text
 * @returns {ChartData}
 */
export function parseValues(text) {
  // Separadores: vírgula, ponto e vírgula ou espaço (decimais com ponto, como no README).
  const list = text.split(/[\s,;]+/).filter(Boolean);
  return normalizeData({ values: list.map((part) => parseNumber(part)) });
}

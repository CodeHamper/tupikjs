// @ts-check
/** Formatação com Intl: números, marcas de eixo e datas ISO (YYYY-MM ou YYYY-MM-DD). Sem DOM. */

/** @typedef {import('./types.js').NumberFormat} NumberFormat */

/**
 * Locale válido ou 'en' quando a tag não existe.
 * @param {string | undefined} locale
 */
export function resolveLocale(locale) {
  try {
    return Intl.getCanonicalLocales(locale || 'en')[0] ?? 'en';
  } catch {
    return 'en';
  }
}

/**
 * @param {string} locale
 * @param {Intl.NumberFormatOptions} options
 */
function buildNumberFormat(locale, options) {
  try {
    return new Intl.NumberFormat(locale, options);
  } catch {
    return new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
  }
}

/**
 * Formatador de valores. percent espera fração (0.42 vira 42%); currency usa o código ISO (BRL, USD...).
 * @param {string | undefined} locale
 * @param {{ format: NumberFormat, currency: string, digits?: number }} options
 * @returns {(value: number) => string}
 */
export function createNumberFormatter(locale, { format, currency, digits }) {
  const loc = resolveLocale(locale);
  /** @type {Intl.NumberFormatOptions} */
  let options;
  if (format === 'compact') options = { notation: 'compact', maximumFractionDigits: digits ?? 1 };
  else if (format === 'percent') options = { style: 'percent', maximumFractionDigits: digits ?? 0 };
  else if (format === 'currency') options = { style: 'currency', currency, maximumFractionDigits: digits ?? 2 };
  else options = { maximumFractionDigits: digits ?? 2 };
  const formatter = buildNumberFormat(loc, options);
  return (value) => formatter.format(value);
}

/**
 * Casas decimais de uma marca de eixo, pelo tamanho do passo.
 * @param {number} step
 */
export function tickDigits(step) {
  for (let digits = 0; digits < 6; digits++) {
    const scaled = step * 10 ** digits;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-9) return digits;
  }
  return 6;
}

/**
 * Formatador de marcas de eixo: as casas decimais acompanham o passo (0, 0.5, 0.25...).
 * @param {string | undefined} locale
 * @param {{ format: NumberFormat, currency: string }} options
 * @returns {(value: number, step: number) => string}
 */
export function createAxisFormatter(locale, options) {
  return (value, step) => createNumberFormatter(locale, { ...options, digits: tickDigits(step) })(value);
}

const ISO_DATE = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/;

/**
 * Todos os rótulos são datas ISO (YYYY-MM ou YYYY-MM-DD)?
 * @param {readonly string[]} labels
 */
export function isDateLabels(labels) {
  return labels.length > 0 && labels.every((label) => ISO_DATE.test(label));
}

/**
 * Opções do Intl para uma data: curta no eixo ("12 nov", "nov" ou "nov 26" se houver mais de um ano), longa no tooltip.
 * @param {boolean} hasDay
 * @param {boolean} long
 * @param {boolean} manyYears
 * @returns {Intl.DateTimeFormatOptions}
 */
function dateOptions(hasDay, long, manyYears) {
  if (hasDay) {
    return long
      ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }
      : { day: 'numeric', month: 'short', timeZone: 'UTC' };
  }
  if (long) return { month: 'long', year: 'numeric', timeZone: 'UTC' };
  return manyYears ? { month: 'short', year: '2-digit', timeZone: 'UTC' } : { month: 'short', timeZone: 'UTC' };
}

/**
 * Formatador de rótulos de categoria. Rótulos que não são datas ISO passam sem mudança.
 * @param {string | undefined} locale
 * @param {readonly string[]} labels
 * @param {boolean} long
 * @returns {(label: string) => string}
 */
export function createLabelFormatter(locale, labels, long) {
  if (!isDateLabels(labels)) return (label) => label;
  const loc = resolveLocale(locale);
  const years = new Set(labels.map((label) => label.slice(0, 4)));
  const manyYears = years.size > 1;
  return (label) => {
    const match = ISO_DATE.exec(label);
    if (!match) return label;
    const hasDay = match[3] !== undefined;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, hasDay ? Number(match[3]) : 1));
    return new Intl.DateTimeFormat(loc, dateOptions(hasDay, long, manyYears)).format(date);
  };
}

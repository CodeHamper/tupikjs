// @ts-check
/** Leitura dos dados de um <tk-chart> pelo DOM: <table>, <script type="application/json"> ou atributos. */
import { normalizeData, parseNumber, parseValues } from '../lib/data.js';

/** @typedef {import('../lib/types.js').ChartData} ChartData */
/** @typedef {import('../lib/types.js').ChartType} ChartType */

/**
 * Valor de uma célula: data-value tem prioridade (cobre formatos ambíguos).
 * @param {HTMLTableCellElement | undefined} cell
 * @returns {number | null}
 */
function cellNumber(cell) {
  if (!cell) return null;
  const raw = cell.dataset.value ?? cell.textContent ?? '';
  return parseNumber(raw);
}

/**
 * Tabela: primeira linha do cabeçalho (thead) traz os nomes das séries; a primeira coluna traz os rótulos.
 * Sem thead, a primeira linha da tabela é o cabeçalho.
 * @param {HTMLTableElement} table
 * @returns {{ data: ChartData, caption: string }}
 */
export function readTable(table) {
  const headRow = table.tHead ? table.tHead.rows[0] : table.rows[0];
  const bodyRows = table.tHead
    ? [...table.tBodies].flatMap((body) => [...body.rows])
    : [...table.rows].slice(1);
  const names = headRow ? [...headRow.cells].slice(1).map((cell) => cell.textContent?.trim() ?? '') : [];
  const labels = bodyRows.map((row) => row.cells[0]?.textContent?.trim() ?? '');
  const series = names.map((name, s) => ({
    name,
    values: bodyRows.map((row) => cellNumber(row.cells[s + 1])),
  }));
  return { data: normalizeData({ labels, series }), caption: table.caption?.textContent?.trim() ?? '' };
}

/**
 * Dados do elemento, na ordem: atributo values, valor do medidor, JSON, tabela.
 * @param {HTMLElement} host
 * @param {ChartType} type
 * @returns {{ data: ChartData, caption: string } | null}
 */
export function readSource(host, type) {
  const values = host.getAttribute('values');
  if (values !== null) return { data: parseValues(values), caption: '' };
  if (type === 'gauge') {
    const value = host.getAttribute('value');
    if (value !== null) return { data: parseValues(value), caption: '' };
  }
  const json = host.querySelector(':scope > script[type="application/json"]');
  if (json) {
    try {
      return { data: normalizeData(JSON.parse(json.textContent ?? '')), caption: '' };
    } catch {
      return null;
    }
  }
  const table = host.querySelector(':scope > table');
  return table instanceof HTMLTableElement ? readTable(table) : null;
}

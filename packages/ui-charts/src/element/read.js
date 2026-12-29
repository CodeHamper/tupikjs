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
 * Numa tabela sem thead, a primeira linha é cabeçalho quando só tem <th>, ou quando só tem <td> e os valores são texto
 * ("Mês | Visitas"). Uma linha com número, data-value ou "—" (valor ausente) é dado.
 * @param {HTMLTableRowElement} row
 */
function isHeaderRow(row) {
  const cells = [...row.cells];
  if (cells.length === 0) return false;
  const heads = cells.filter((cell) => cell.tagName === 'TH').length;
  if (heads > 0) return heads === cells.length;
  const values = cells.slice(1);
  return values.every((cell) => cellNumber(cell) === null) && values.some((cell) => /\p{L}/u.test(cell.textContent ?? ''));
}

/**
 * Tabela: a primeira coluna traz os rótulos e cada outra coluna é uma série. Os nomes das séries vêm da primeira linha
 * do thead ou, sem ele, da primeira linha quando ela é cabeçalho (`isHeaderRow`). Sem cabeçalho nenhuma linha se perde:
 * a série fica sem nome, ou numerada quando há mais de uma. O tfoot (totais) nunca é dado.
 * @param {HTMLTableElement} table
 * @returns {{ data: ChartData, caption: string }}
 */
export function readTable(table) {
  const rows = [...table.rows].filter((row) => row.parentElement !== table.tHead && row.parentElement !== table.tFoot);
  const first = rows[0];
  const headRow = table.tHead?.rows[0] ?? (first && isHeaderRow(first) ? first : undefined);
  const bodyRows = headRow === first ? rows.slice(1) : rows;
  const columns = Math.max(0, ...bodyRows.map((row) => row.cells.length - 1));
  const headerCells = headRow ? [...headRow.cells].slice(1) : [];
  const names = headRow
    ? headerCells.map((cell) => cell.textContent?.trim() ?? '')
    : Array.from({ length: columns }, (_, i) => (columns > 1 ? String(i + 1) : ''));
  const labels = bodyRows.map((row) => row.cells[0]?.textContent?.trim() ?? '');
  const series = names.map((name, s) => {
    /** @type {{ name: string, values: (number | null)[], type?: string, axis?: string, dash?: string }} */
    const item = {
      name,
      values: bodyRows.map((row) => cellNumber(row.cells[s + 1])),
    };
    const cell = headerCells[s];
    if (cell) {
      const type = cell.dataset.type;
      const axis = cell.dataset.axis;
      if (type !== undefined) item.type = type;
      if (axis !== undefined) item.axis = axis;
      if (cell.hasAttribute('data-dash')) item.dash = cell.getAttribute('data-dash') ?? '';
    }
    return item;
  });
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

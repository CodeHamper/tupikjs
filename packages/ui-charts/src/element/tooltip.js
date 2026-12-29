// @ts-check
/** Tooltip e legenda em DOM. Todo texto entra por textContent: nada de HTML vindo dos dados. */

/** @typedef {{ cls: string, name: string, value: string, dash?: import('../lib/types.js').SeriesDash }} TipRow */

/** @returns {HTMLDivElement} */
export function createTooltip() {
  const el = document.createElement('div');
  el.className = 'chart-tooltip';
  el.hidden = true;
  el.setAttribute('aria-hidden', 'true');
  return el;
}

/**
 * @param {HTMLElement} el
 * @param {string} title
 * @param {TipRow[]} rows
 */
export function fillTooltip(el, title, rows) {
  const head = document.createElement('div');
  head.className = 'chart-tooltip-title';
  head.textContent = title;
  const items = rows.map((row) => {
    const line = document.createElement('div');
    line.className = 'chart-tooltip-row';
    const swatch = document.createElement('span');
    swatch.className = `chart-swatch ${row.cls}${row.dash ? ` tk-dash-${row.dash}` : ''}`;
    if (row.dash) swatch.dataset.dash = row.dash;
    const name = document.createElement('span');
    name.className = 'chart-tooltip-name';
    name.textContent = row.name;
    const value = document.createElement('span');
    value.className = 'chart-tooltip-value';
    value.textContent = row.value;
    line.append(swatch, name, value);
    return line;
  });
  el.replaceChildren(head, ...items);
}

/**
 * Região viva que recebe o texto do ponto focado: o tooltip visual segue aria-hidden, então sem ela o
 * valor não chega a quem usa leitor de tela. Escondida visualmente (ver `.chart-live` em charts.css).
 * @returns {HTMLDivElement}
 */
export function createLiveRegion() {
  const el = document.createElement('div');
  el.className = 'chart-live';
  el.setAttribute('aria-live', 'polite');
  el.setAttribute('aria-atomic', 'true');
  return el;
}

/**
 * Texto anunciado para um ponto: título e uma linha por série, separadas por ponto.
 * Sem DOM, para ser testado em Node.
 * @param {string} title
 * @param {TipRow[]} rows
 * @returns {string}
 */
export function announcementOf(title, rows) {
  return [title, ...rows.map((row) => `${row.name}: ${row.value}`)].filter(Boolean).join('. ');
}

/**
 * Posiciona o tooltip acima do ponto (ou abaixo, perto do topo), sem sair da largura do gráfico.
 * @param {HTMLElement} el
 * @param {number} hostWidth
 * @param {number} x
 * @param {number} y
 */
export function placeTooltip(el, hostWidth, x, y) {
  el.hidden = false;
  const half = el.offsetWidth / 2;
  const left = Math.min(Math.max(x, half), Math.max(half, hostWidth - half));
  el.style.left = `${left}px`;
  el.style.top = `${y}px`;
  el.dataset.side = y < el.offsetHeight + 16 ? 'below' : 'above';
}

/**
 * Legenda: um item por série (ou por fatia). value e dash são opcionais.
 * @param {{ cls: string, name: string, value?: string, dash?: import('../lib/types.js').SeriesDash }[]} items
 * @returns {HTMLUListElement}
 */
export function buildLegend(items) {
  const list = document.createElement('ul');
  list.className = 'chart-legend';
  list.append(
    ...items.map((item) => {
      const li = document.createElement('li');
      const swatch = document.createElement('span');
      swatch.className = `chart-swatch ${item.cls}${item.dash ? ` tk-dash-${item.dash}` : ''}`;
      if (item.dash) {
        swatch.dataset.dash = item.dash;
        li.dataset.dash = item.dash;
      }
      const name = document.createElement('span');
      name.textContent = item.name;
      li.append(swatch, name);
      if (item.value !== undefined) {
        const value = document.createElement('span');
        value.className = 'chart-legend-value';
        value.textContent = item.value;
        li.append(value);
      }
      return li;
    }),
  );
  return list;
}

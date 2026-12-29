// @ts-check
/** Filtro do MutationObserver do <tk-chart>: separa o que o próprio gráfico mexeu do que veio do usuário. */

/** Seletor dos nós criados pelo gráfico (view, tooltip, legenda e região ao vivo). */
const OWN = '.chart-view, .chart-tooltip, .chart-legend, .chart-live';
const ELEMENT_NODE = 1;

/** Opções do observer: conteúdo da tabela, valor e opções de série nas células de cabeçalho. */
export const OBSERVE_OPTIONS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-value', 'data-type', 'data-axis', 'data-dash'] };

/**
 * Nó criado pelo próprio gráfico. Nó já removido só se compara consigo mesmo (closest não sobe).
 * @param {Node} node
 */
export function isOwnNode(node) {
  const element = node.nodeType === ELEMENT_NODE ? /** @type {Element} */ (node) : node.parentElement;
  return Boolean(element?.closest(OWN));
}

/**
 * Registro de mutação que vem só do próprio gráfico. Olha primeiro onde a mudança aconteceu:
 * dentro da view, do tooltip ou da região ao vivo é sempre interno, mesmo com os nós antigos já soltos.
 * No host, só inserir ou tirar a legenda é interno. Mudança na tabela ou nos dados do usuário devolve false.
 * @param {MutationRecord} record
 */
export function isOwnRecord(record) {
  if (isOwnNode(record.target)) return true;
  if (record.type !== 'childList') return false;
  const changed = [...record.addedNodes, ...record.removedNodes];
  return changed.length > 0 && changed.every((node) => isOwnNode(node));
}

import { describe, expect, it } from 'vitest';
import { OBSERVE_OPTIONS, isOwnRecord } from '../src/element/mutations.js';

/** Elemento mínimo: classe, pai e closest() por classe (o suficiente para o filtro). */
function el(className = '', parent = null) {
  const node = {
    nodeType: 1,
    className,
    parentElement: parent,
    closest(selector) {
      const wanted = selector.split(',').map((part) => part.trim().slice(1));
      for (let cur = node; cur; cur = cur.parentElement) {
        if (cur.className.split(' ').some((name) => wanted.includes(name))) return cur;
      }
      return null;
    },
  };
  return node;
}
const text = (parent = null) => ({ nodeType: 3, parentElement: parent });
const record = (type, target, added = [], removed = []) => ({ type, target, addedNodes: added, removedNodes: removed });

const host = el('tk-chart');
const view = el('chart-view', host);
const tooltip = el('chart-tooltip', host);
const live = el('chart-live', host);
const table = el('', host);
const cell = el('', table);

describe('filtro de mutações do tk-chart', () => {
  it('trocar o SVG dentro da view não redesenha, mesmo com o SVG antigo já solto', () => {
    expect(isOwnRecord(record('childList', view, [el('tk-svg', view)], [el('tk-svg')]))).toBe(true);
  });

  it('atualizar o tooltip e a região ao vivo não redesenha', () => {
    expect(isOwnRecord(record('childList', tooltip, [el('chart-tooltip-row', tooltip)], [el('chart-tooltip-row')]))).toBe(true);
    expect(isOwnRecord(record('childList', live, [text(live)], [text()]))).toBe(true);
  });

  it('inserir ou tirar a legenda do host não redesenha', () => {
    expect(isOwnRecord(record('childList', host, [el('chart-legend', host)]))).toBe(true);
    expect(isOwnRecord(record('childList', host, [], [el('chart-legend')]))).toBe(true);
  });

  it('mudança na tabela do usuário redesenha', () => {
    expect(isOwnRecord(record('childList', cell, [text(cell)], [text()]))).toBe(false);
    expect(isOwnRecord(record('characterData', text(cell)))).toBe(false);
    expect(isOwnRecord(record('childList', host, [], [table]))).toBe(false);
  });

  it('trocar o data-value de uma célula redesenha', () => {
    expect(OBSERVE_OPTIONS.attributeFilter).toContain('data-value');
    expect(isOwnRecord(record('attributes', cell))).toBe(false);
  });

  it('trocar data-type, data-axis ou data-dash do cabeçalho redesenha', () => {
    for (const attribute of ['data-type', 'data-axis', 'data-dash']) {
      expect(OBSERVE_OPTIONS.attributeFilter).toContain(attribute);
    }
    expect(isOwnRecord(record('attributes', cell))).toBe(false);
  });
});

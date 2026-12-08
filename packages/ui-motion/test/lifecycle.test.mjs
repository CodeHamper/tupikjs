// Ciclo de vida e efeitos com DOM: destroy() devolve a página legível, ímã sem tremor, indicador
// ligado uma vez, ícones desenhados, inclinação delegada e minify que respeita aspas.
import { describe, expect, it } from 'vitest';
import { buildMotion } from '../scripts/build.mjs';
import { minify } from '../../../scripts/css-minify.mjs';
import { fakePage, h } from './fake-dom.mjs';

const { js, minView } = await buildMotion();
const tick = () => Promise.resolve();

describe('destroy() das entradas', () => {
  const setup = () => {
    const title = h('h2', { 'data-motion-text': '' }, 'Olá ', h('strong', {}, 'mundo'), ' novo');
    const below = h('p', { 'data-motion': 'fade-up' }, 'abaixo da tela');
    const list = h('ul', { 'data-stagger': '' }, h('li'), h('li'));
    const page = fakePage(js, { body: h('body', {}, title, below, list) });
    return { page, title, below, list };
  };

  it('mostra o que nunca apareceu e devolve o texto dividido em palavras', () => {
    const { page, title, below } = setup();
    const handle = page.api.init(page.body);
    expect(title.querySelectorAll('.motion-word').length).toBe(3);
    expect(below.classList.contains('is-visible')).toBe(false);
    handle.destroy();
    expect(below.classList.contains('is-visible')).toBe(true);
    expect(title.classList.contains('is-visible')).toBe(true);
    expect(title.querySelectorAll('.motion-word').length).toBe(0);
    expect(title.childNodes.map((n) => n.textContent)).toEqual(['Olá ', 'mundo', ' novo']);
    expect(title.querySelector('strong').childNodes.length).toBe(1);
  });

  it('libera os elementos: um init() seguinte prepara tudo de novo', () => {
    const { page, title, below, list } = setup();
    page.api.init(page.body).destroy();
    for (const el of [title, below, list]) expect(el.hasAttribute('data-motion-ready')).toBe(false);
    page.api.init(page.body);
    expect(title.querySelectorAll('.motion-word').length).toBe(3);
    expect(page.observers.intersection.some((io) => io.observed.some((o) => o.target === below))).toBe(true);
  });

  it('expõe o handle da inicialização automática em TupikMotion.auto', async () => {
    const page = fakePage(js, { auto: true });
    expect(page.api.auto).toBe(null);
    await tick();
    expect(typeof page.api.auto.destroy).toBe('function');
  });
});

describe('ímã (.motion-magnetic)', () => {
  /** A caixa medida inclui o translate gravado, como no navegador. */
  const setup = (strength) => {
    const magnet = h('span', { class: 'motion-magnetic', ...(strength ? { 'data-magnetic-strength': strength } : {}) });
    const page = fakePage(js, {
      body: h('body', {}, magnet),
      translateOf: (el) => (el.props.has('--motion-magnetic-x') ? `${el.props.get('--motion-magnetic-x')} ${el.props.get('--motion-magnetic-y')}` : 'none'),
    });
    magnet.getBoundingClientRect = () => ({
      left: 100 + Number.parseFloat(magnet.props.get('--motion-magnetic-x') ?? '0'),
      top: 100 + Number.parseFloat(magnet.props.get('--motion-magnetic-y') ?? '0'),
      width: 100,
      height: 40,
    });
    page.api.init(page.body);
    const at = (x, y) => {
      page.fire('pointermove', { pointerType: 'mouse', target: magnet, clientX: x, clientY: y });
      page.flush();
      return [magnet.props.get('--motion-magnetic-x'), magnet.props.get('--motion-magnetic-y')];
    };
    return { at };
  };

  it('fica parado com o ponteiro parado: mede a caixa em repouso, sem realimentar', () => {
    const { at } = setup();
    const first = at(180, 130);
    expect(first).toEqual(['9.0px', '3.0px']);
    expect(at(180, 130)).toEqual(first);
    expect(at(180, 130)).toEqual(first);
  });

  it('força acima de 1 vale 1: não troca de lado a cada quadro', () => {
    const { at } = setup('5');
    const first = at(160, 125);
    expect(first).toEqual(['10.0px', '5.0px']);
    expect(at(160, 125)).toEqual(first);
  });

  it('magnetOffset limita a força entre 0 e 1', () => {
    const { api } = fakePage(js);
    const rect = { left: 0, top: 0, width: 100, height: 40 };
    expect(api.magnetOffset(rect, 60, 20, 5, 16)).toEqual(api.magnetOffset(rect, 60, 20, 1, 16));
    expect(api.magnetOffset(rect, 60, 30, -2, 16)).toEqual({ x: 0, y: 0 });
  });
});

describe('ponteiro: inclinação e rolagem', () => {
  it('.motion-tilt usa o ouvinte delegado, sem ouvinte no elemento', () => {
    const card = h('div', { class: 'motion-tilt' });
    card.rect = { left: 0, top: 0, width: 100, height: 100 };
    const page = fakePage(js, { body: h('body', {}, card) });
    page.api.init(page.body);
    expect(page.count('pointermove')).toBe(1);
    expect(card.listeners).toEqual([]);
    page.fire('pointermove', { pointerType: 'mouse', target: card, clientX: 100, clientY: 0 });
    page.flush();
    expect(card.props.get('--motion-ry')).toBe('6.00deg');
    expect(card.props.get('--motion-rx')).toBe('5.00deg');
    page.fire('pointerout', { relatedTarget: null });
    expect(card.props.has('--motion-ry')).toBe(false);
  });

  it('rolar com o ponteiro parado solta o holofote que saiu de baixo dele', () => {
    const card = h('div', { class: 'motion-spotlight' });
    const other = h('div');
    const page = fakePage(js, { body: h('body', {}, card, other), hit: other });
    const handle = page.api.init(page.body);
    page.fire('pointermove', { pointerType: 'mouse', target: card, clientX: 10, clientY: 10 });
    page.flush();
    expect(card.hasAttribute('data-pointer')).toBe(true);
    page.fire('scroll', {});
    page.flush();
    expect(card.hasAttribute('data-pointer')).toBe(false);
    handle.destroy();
    expect(page.count('scroll')).toBe(0);
  });
});

describe('indicador deslizante', () => {
  it('caixa sem opção selecionada não é ligada de novo a cada init()', () => {
    const box = h('div', { class: 'segmented motion-indicator' }, h('label'), h('label'));
    const page = fakePage(js, { body: h('body', {}, box) });
    page.api.init(page.body);
    page.api.init(page.body);
    expect(box.listeners.filter((l) => l.type === 'change').length).toBe(1);
    expect(box.hasAttribute('data-indicator')).toBe(false);
  });

  it('opção acrescentada depois passa a ser observada no tamanho', () => {
    const tab = h('button', { 'aria-selected': 'true' });
    const box = h('div', { class: 'tabs motion-indicator' }, tab);
    const page = fakePage(js, { body: h('body', {}, box) });
    page.api.init(page.body);
    expect(box.hasAttribute('data-indicator')).toBe(true);
    const added = h('button');
    box.append(added);
    page.observers.mutation.at(-1).fire([{ target: box, addedNodes: [added] }]);
    expect(page.observers.resize.at(-1).observed.map((o) => o.target)).toContain(added);
  });
});

describe('ícones desenhados', () => {
  it('devolve o pathLength do autor e não toca nas formas de <defs>', () => {
    const own = h('path', { pathLength: '10' });
    const plain = h('circle');
    const inDefs = h('path');
    const svg = h('svg', { class: 'motion-icon-draw' }, h('defs', {}, inDefs), own, plain);
    const page = fakePage(js, { body: h('body', {}, svg) });
    const handle = page.api.init(page.body);
    expect([own, plain].map((s) => s.getAttribute('pathLength'))).toEqual(['1', '1']);
    expect(inDefs.hasAttribute('pathLength')).toBe(false);
    handle.destroy();
    expect(own.getAttribute('pathLength')).toBe('10');
    expect(plain.hasAttribute('pathLength')).toBe(false);
  });
});

describe('odômetro em idioma com dígitos próprios', () => {
  it('gira rodas com 0 a 9 também em ar-EG', () => {
    const odo = h('span', { 'data-odometer': '42', lang: 'ar-EG' }, '42');
    const page = fakePage(js, { body: h('body', {}, odo) });
    page.api.init(page.body);
    expect(odo.querySelectorAll('.motion-odometer-digit').length).toBe(2);
    expect(page.api.formatCount(42, 'ar-EG', 0, true)).toBe('42');
    expect(page.api.formatCount(42, 'ar-EG')).not.toBe('42');
  });
});

describe('minify', () => {
  it('não mexe no que está entre aspas nem no comentário de licença', () => {
    expect(minify('/*! a: b */ a::after { content: "x: y ; z" ; } /* fora */ b > c { color : red; }')).toBe(
      '/*! a: b */ a::after{content:"x: y ; z"}b>c{color :red}',
    );
  });

  it('view-transitions.min.css mantém o comentário de licença', () => {
    expect(minView.startsWith('/*! @tupik/ui-motion: transições entre páginas */')).toBe(true);
  });
});

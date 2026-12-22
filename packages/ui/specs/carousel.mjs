import { attr, l } from './helpers.mjs';

export default [
  {
    id: 'carousel', doc: 'carousel', base: ['.carousel'], parts: ['carousel-track', 'carousel-controls', 'carousel-status'],
    name: l('Carousel', 'Carrossel'),
    description: l(
      'A strip of items that scrolls and snaps, with previous and next buttons and a count. The scrolling is native; `ui.js` wires the buttons. Without JavaScript the strip still scrolls, with its scrollbar showing.',
      'Uma faixa de itens que rola e encaixa, com botões de anterior e próximo e uma contagem. A rolagem é nativa; o `ui.js` liga os botões. Sem JavaScript a faixa continua rolando, com a barra de rolagem à vista.',
    ),
    attributes: [
      attr('data-carousel', '.carousel', 'Turns the behavior on.', 'Liga o comportamento.'),
      attr('data-carousel-step="1"', '.carousel button', 'Goes to the next item; `-1` goes back.', 'Vai para o próximo item; `-1` volta.'),
    ],
    script: true,
    a11y: [
      l('Use a `<section>` with `aria-label` and a list for the items, so the count is announced.', 'Use uma `<section>` com `aria-label` e uma lista para os itens, para a contagem ser anunciada.'),
      l('`tabindex="0"` on `.carousel-track` lets the arrow keys scroll it. The buttons need an `aria-label`; at the ends they get `aria-disabled="true"` and keep the focus.', '`tabindex="0"` no `.carousel-track` deixa as setas rolarem a faixa. Os botões precisam de `aria-label`; nas pontas ganham `aria-disabled="true"` e mantêm o foco.'),
      l('With `aria-live="polite"` on `.carousel-status` the position is announced when it changes.', 'Com `aria-live="polite"` no `.carousel-status` a posição é anunciada quando muda.'),
      l('It never moves by itself, and under `prefers-reduced-motion` the buttons jump without the smooth scroll.', 'Ele nunca anda sozinho, e com `prefers-reduced-motion` os botões pulam sem a rolagem suave.'),
    ],
    do: [l('Set `--slide` to a little less than a full width (`85%`) so the next item peeks in.', 'Defina `--slide` um pouco abaixo da largura inteira (`85%`) para o próximo item aparecer na ponta.')],
    dont: [l('Do not hide something people need in the last items; show it in the page.', 'Não esconda algo necessário nos últimos itens; mostre na página.')],
  },
];

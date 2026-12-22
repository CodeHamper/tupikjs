import { attr, l } from './helpers.mjs';

export default [
  {
    id: 'resizable', doc: 'resizable', base: ['.resizable'], parts: ['resizable-pane', 'resizable-handle'],
    name: l('Resizable panels', 'Painéis redimensionáveis'),
    description: l(
      'Two panels with a divider people drag, or move with the keyboard. `--pane` sets the size of the first one. Side by side from 48rem up; below that the panels stack and the divider goes away. Without JavaScript the sizes are fixed.',
      'Dois painéis com um divisor que a pessoa arrasta ou move pelo teclado. `--pane` define o tamanho do primeiro. Lado a lado a partir de 48rem; abaixo disso os painéis empilham e o divisor some. Sem JavaScript os tamanhos são fixos.',
    ),
    attributes: [
      attr('data-resizable', '.resizable', 'Turns the behavior on.', 'Liga o comportamento.'),
      attr('data-min="20"', '.resizable', 'Smallest size of the first panel, in percent. Default 15.', 'Menor tamanho do primeiro painel, em porcentagem. Padrão 15.'),
      attr('data-max="70"', '.resizable', 'Largest size of the first panel, in percent. Default 85.', 'Maior tamanho do primeiro painel, em porcentagem. Padrão 85.'),
      attr('data-orientation="vertical"', '.resizable', 'One panel above the other, at any width, inside the height of `--resizable-h`.', 'Um painel sobre o outro, em qualquer largura, dentro da altura de `--resizable-h`.'),
    ],
    script: true,
    a11y: [
      l('The divider is a focusable `role="separator"` with `aria-valuenow`, `aria-valuemin` and `aria-valuemax`. Give it an `aria-label` and `aria-controls` with the `id` of the first panel.', 'O divisor é um `role="separator"` focável com `aria-valuenow`, `aria-valuemin` e `aria-valuemax`. Dê a ele um `aria-label` e um `aria-controls` com o `id` do primeiro painel.'),
      l('Arrows move it by 2%, with Shift by 10%; Home and End go to the limits. A double click returns to the first size.', 'Setas movem 2%, com Shift 10%; Home e End vão aos limites. Clique duplo volta ao tamanho inicial.'),
    ],
    do: [l('Save the size from the `tk:resize` event if people come back to the same screen.', 'Guarde o tamanho a partir do evento `tk:resize` se a pessoa volta sempre à mesma tela.')],
    dont: [l('Do not hide content that only shows when a panel is widened.', 'Não esconda conteúdo que só aparece quando um painel é alargado.')],
  },
];

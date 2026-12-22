import { attr, l } from './helpers.mjs';

export default [
  {
    id: 'tree', doc: 'tree', base: ['.tree'], parts: ['tree-item'],
    name: l('Tree', 'Árvore'),
    description: l(
      'Nested lists that expand and collapse: folders, categories, an organization. You write plain `<ul>` and `<li>`; `ui.js` adds the tree roles, the states and the keyboard. Without JavaScript it is a list with everything open.',
      'Listas aninhadas que abrem e recolhem: pastas, categorias, uma organização. Você escreve `<ul>` e `<li>` comuns; o `ui.js` põe os papéis de árvore, os estados e o teclado. Sem JavaScript é uma lista com tudo aberto.',
    ),
    attributes: [
      attr('data-tree', '.tree', 'Turns the behavior on.', 'Liga o comportamento.'),
      attr('data-expanded="false"', '.tree li', 'Starts collapsed. On an item without a nested list it says there are children to load.', 'Começa recolhido. Num item sem lista aninhada diz que há filhos para carregar.'),
      attr('data-value="<value>"', '.tree li', 'What `tk:tree-select` and `tk:tree-toggle` carry in `detail.value`.', 'O que `tk:tree-select` e `tk:tree-toggle` levam em `detail.value`.'),
      attr('role="tree"', '.tree', 'Set by `ui.js`, with `treeitem` and `group` inside.', 'Colocado pelo `ui.js`, com `treeitem` e `group` dentro.'),
      attr('aria-expanded', '.tree li', 'Current state, kept by `ui.js`.', 'Estado atual, mantido pelo `ui.js`.'),
      attr('aria-selected="true"', '.tree li', 'The selected item. Write it on one item for the first selection; `ui.js` moves it.', 'O item selecionado. Escreva em um item para a seleção inicial; o `ui.js` a move.'),
      attr('aria-current="page"', 'a.tree-item', 'The current page, when the items are links.', 'A página atual, quando os itens são links.'),
      attr('aria-disabled="true"', '.tree li', 'An unavailable item: it receives focus and does nothing.', 'Um item indisponível: recebe foco e não faz nada.'),
      attr('aria-busy="true"', '.tree li', 'Children being loaded; shows a spinner on the row.', 'Filhos sendo carregados; mostra um indicador na linha.'),
    ],
    script: true,
    a11y: [
      l('Up and Down arrows move through the visible items, Home and End go to the ends. Right opens an item and then enters it; Left collapses it and then goes to its parent.', 'Setas para cima e para baixo andam pelos itens à vista, Home e End vão às pontas. Direita abre o item e depois entra nele; esquerda recolhe e depois vai para o item de cima.'),
      l('Enter or Space does what a click does. Typing letters goes to the next item that starts with them.', 'Enter ou Espaço faz o mesmo que o clique. Digitar letras vai para o próximo item que começa com elas.'),
      l('The tree is one focus stop. Name it with `aria-label`; each item is named after its own row only.', 'A árvore é uma só parada de foco. Dê nome a ela com `aria-label`; cada item tem o nome só da sua linha.'),
    ],
    do: [l('Use it for a hierarchy people browse, with three levels or more.', 'Use para uma hierarquia que a pessoa percorre, com três níveis ou mais.')],
    dont: [
      l('Do not put buttons or fields inside a row; the arrow keys belong to the tree.', 'Não coloque botões nem campos dentro de uma linha; as setas são da árvore.'),
      l('Do not use it for one level of links; that is `.menu`.', 'Não use para um nível só de links; isso é `.menu`.'),
    ],
  },
];

import { l } from '../../i18n';
import { tree, treeLinks } from '../app-components';
import type { Lang } from '../snippets';
import type { UiDocPage } from '../types';

/** Árvore: listas aninhadas que abrem e recolhem, com o teclado de árvore. */

const both = (render: (lang: Lang) => string) => l(render('en'), render('pt'));

const page: UiDocPage = {
  slug: 'tree',
  group: 'components',
  order: 13,
  title: l('Tree', 'Árvore'),
  description: l(
    'Nested lists that expand and collapse, with full keyboard support, for folders, categories and topics.',
    'Listas aninhadas que abrem e recolhem, com teclado completo, para pastas, categorias e assuntos.',
  ),
  sections: [
    {
      id: 'overview',
      title: l('Tree', 'Árvore'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Write nested lists: a \`<ul class="tree" data-tree>\`, with a \`.tree-item\` as the first thing in each \`<li>\` and a \`<ul>\` after it when there are children. You do not write ARIA: \`ui.js\` adds the tree roles, names each item after its row and keeps \`aria-expanded\` and \`aria-selected\`.

            Items start open. \`data-expanded="false"\` starts one collapsed, and \`aria-selected="true"\` marks the first selection. Without JavaScript it is a list with everything open.
            `,
            `
            Escreva listas aninhadas: um \`<ul class="tree" data-tree>\`, com um \`.tree-item\` no começo de cada \`<li>\` e um \`<ul>\` depois dele quando há filhos. Você não escreve ARIA: o \`ui.js\` põe os papéis de árvore, dá a cada item o nome da sua linha e mantém \`aria-expanded\` e \`aria-selected\`.

            Os itens começam abertos. \`data-expanded="false"\` começa um recolhido, e \`aria-selected="true"\` marca a seleção inicial. Sem JavaScript é uma lista com tudo aberto.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: both((lang) => tree(lang)) },
      ],
    },
    {
      id: 'links',
      title: l('Tree of links', 'Árvore de links'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            When the items are pages, make the \`.tree-item\` an \`<a>\` and mark the current one with \`aria-current="page"\`. Enter follows the link. The tree starts with the keyboard on the current page.
            `,
            `
            Quando os itens são páginas, faça do \`.tree-item\` um \`<a>\` e marque a atual com \`aria-current="page"\`. Enter segue o link. O foco do teclado começa na página atual.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: both((lang) => treeLinks(lang, '#links')) },
      ],
    },
    {
      id: 'events',
      title: l('Events and loading on demand', 'Eventos e carga sob demanda'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Both events bubble from the item and carry its \`data-value\`:

            - \`tk:tree-select\` (\`{ value }\`) when an item that is not a link is chosen.
            - \`tk:tree-toggle\` (\`{ value, expanded }\`) when an item opens or collapses.

            To load children on demand, write \`data-expanded="false"\` on an item without a list. When it opens, set \`aria-busy="true"\`, append the \`<ul>\` and remove the attribute.
            `,
            `
            Os dois eventos sobem a partir do item e levam o \`data-value\` dele:

            - \`tk:tree-select\` (\`{ value }\`) quando um item que não é link é escolhido.
            - \`tk:tree-toggle\` (\`{ value, expanded }\`) quando um item abre ou recolhe.

            Para carregar os filhos sob demanda, escreva \`data-expanded="false"\` num item sem lista. Quando ele abrir, coloque \`aria-busy="true"\`, acrescente o \`<ul>\` e tire o atributo.
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'js',
          code: `document.addEventListener('tk:tree-toggle', async ({ target, detail }) => {
  if (!detail.expanded || target.querySelector('ul')) return;
  target.setAttribute('aria-busy', 'true');
  const response = await fetch(\`/folders?path=\${encodeURIComponent(detail.value)}\`);
  target.insertAdjacentHTML('beforeend', await response.text()); // a <ul> rendered by your server
  target.removeAttribute('aria-busy');
});`,
        },
      ],
    },
    {
      id: 'keyboard',
      title: l('Keyboard', 'Teclado'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Key | What it does |
            | --- | --- |
            | Up, Down | Previous and next visible item |
            | Right | Opens the item; if it is open, goes to its first child |
            | Left | Collapses the item; if it is collapsed, goes to its parent |
            | Home, End | First and last visible item |
            | Enter, Space | The same as a click |
            | Letters | Next item that starts with what was typed |
            `,
            `
            | Tecla | O que faz |
            | --- | --- |
            | Para cima, para baixo | Item visível anterior e seguinte |
            | Direita | Abre o item; se já está aberto, vai para o primeiro filho |
            | Esquerda | Recolhe o item; se já está recolhido, vai para o item pai |
            | Home, End | Primeiro e último item visível |
            | Enter, Espaço | O mesmo que o clique |
            | Letras | Próximo item que começa com o que foi digitado |
            `,
          ),
        },
      ],
    },
    {
      id: 'rules',
      title: l('Rules', 'Regras'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Name the tree with \`aria-label\`.
            - Use a tree when there are three levels or more. For one level of links use \`.menu\`; for questions and answers use the accordion.
            - Do not put buttons or fields in a row. Actions for the selected item go in a toolbar next to the tree.
            - Explain an unavailable item in its own text ("Archive (no access)").
            `,
            `
            - Dê nome à árvore com \`aria-label\`.
            - Use a árvore quando houver três níveis ou mais. Para um nível só de links use \`.menu\`; para perguntas e respostas use o acordeão.
            - Não coloque botões nem campos numa linha. As ações do item selecionado vão numa barra ao lado da árvore.
            - Explique um item indisponível no próprio texto ("Arquivo morto (sem acesso)").
            `,
          ),
        },
      ],
    },
  ],
};

export default page;

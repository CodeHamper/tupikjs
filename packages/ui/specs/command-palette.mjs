import { attr, l } from './helpers.mjs';

const doc = 'command-palette';

export default [
  {
    id: 'command', doc, base: ['.command'], parts: ['command-search', 'command-input', 'command-list', 'command-group', 'command-item', 'command-empty'],
    name: l('Command palette', 'Paleta de comandos'),
    description: l(
      'A `<dialog class="modal command">` with a search field and a list of links and actions, opened by a button or a keyboard shortcut. `ui.js` filters the list as people type, ignoring accents and word order.',
      'Um `<dialog class="modal command">` com um campo de busca e uma lista de links e ações, aberto por um botão ou por um atalho de teclado. O `ui.js` filtra a lista enquanto se digita, sem ligar para acentos nem para a ordem das palavras.',
    ),
    attributes: [
      attr('data-command', '.command', 'Turns the behavior on. With the value `remote` the application replaces the items and `ui.js` only handles the keyboard.', 'Liga o comportamento. Com o valor `remote` a aplicação troca os itens e o `ui.js` cuida só do teclado.'),
      attr('data-hotkey="mod+k"', 'button, a, input', 'Keyboard shortcut that clicks the element, or focuses it when it is a field. `mod` is Cmd on a Mac and Ctrl elsewhere; a shortcut without `mod` or `alt` is ignored.', 'Atalho de teclado que clica no elemento, ou o foca quando é um campo. `mod` é Cmd no Mac e Ctrl nos outros; um atalho sem `mod` nem `alt` é ignorado.'),
      attr('data-keywords="<words>"', '.command-item', 'Extra words that find the item.', 'Palavras extras que encontram o item.'),
      attr('data-value="<value>"', '.command-item', 'What the `tk:command` event carries in `detail.value`.', 'O que o evento `tk:command` leva em `detail.value`.'),
      attr('open', 'dialog.command', 'Native open state.', 'Estado aberto nativo.'),
      attr('aria-selected="true"', '.command-item', 'The active item, set by `ui.js`.', 'O item ativo, marcado pelo `ui.js`.'),
      attr('aria-disabled="true"', '.command-item', 'An unavailable item: dimmed and skipped by the arrow keys.', 'Um item indisponível: esmaecido e pulado pelas setas.'),
    ],
    script: true,
    a11y: [
      l('Focus stays in the field (`role="combobox"`); the active item is exposed through `aria-activedescendant` and scrolled into view.', 'O foco fica no campo (`role="combobox"`); o item ativo é exposto por `aria-activedescendant` e rolado até aparecer.'),
      l('Up and Down arrows move and wrap around, Enter runs the active item, Escape closes. The number of results is announced.', 'Setas para cima e para baixo movem e dão a volta, Enter aciona o item ativo, Esc fecha. O número de resultados é anunciado.'),
      l('The shortcut element gets `aria-keyshortcuts`, and a `<kbd>` inside it is written for the platform (⌘ K or Ctrl K).', 'O elemento do atalho ganha `aria-keyshortcuts`, e um `<kbd>` dentro dele é escrito para a plataforma (⌘ K ou Ctrl K).'),
      l('Name the dialog, the field and the list with `aria-label`.', 'Dê nome ao diálogo, ao campo e à lista com `aria-label`.'),
    ],
    do: [
      l('Open it from a visible button or link too; a link with `data-open` still goes to its `href` when there is no JavaScript.', 'Abra também por um botão ou link visível; um link com `data-open` continua indo para o seu `href` quando não há JavaScript.'),
      l('Write destinations as `<a>` and actions as `<button>`, both with `role="option"`.', 'Escreva destinos como `<a>` e ações como `<button>`, os dois com `role="option"`.'),
    ],
    dont: [l('Do not put an action only in the palette; it is a shortcut to what the interface already offers.', 'Não deixe uma ação só na paleta; ela é um atalho para o que a interface já oferece.')],
  },
];

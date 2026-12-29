import { attr, l } from './helpers.mjs';

const doc = 'menus-modals';

export default [
  {
    id: 'dropdown', doc, base: ['.dropdown'], parts: ['dropdown-menu'], modifiers: ['dropdown-end', 'dropdown-up'],
    name: l('Dropdown', 'Menu suspenso'),
    description: l('A menu that opens from a button, built on `<details>` and `<summary>`: it works without JavaScript. `dropdown-end` aligns it to the end and `dropdown-up` opens it upwards.', 'Um menu que abre a partir de um botão, feito com `<details>` e `<summary>`: funciona sem JavaScript. `dropdown-end` alinha no fim e `dropdown-up` abre para cima.'),
    attributes: [
      attr('open', 'details.dropdown', 'Native open state.', 'Estado aberto nativo.'),
      attr('data-state="open"', '.dropdown', 'Open state of an element that is not a `<details>`, set by the application.', 'Estado aberto de um elemento que não é `<details>`, colocado pela aplicação.'),
    ],
    script: true,
    a11y: [
      l('The `<summary>` is the native disclosure button: Enter or Space toggles it and its expanded state is announced.', 'O `<summary>` é o botão nativo de abrir: Enter ou Espaço alterna e o estado expandido é anunciado.'),
      l('With `ui.js`: Escape closes it and returns focus to the `<summary>`, without closing a modal around it; a click outside or on an item closes it; opening one closes the others.', 'Com o `ui.js`: Esc fecha e devolve o foco ao `<summary>`, sem fechar um modal em volta; clique fora ou num item fecha; abrir um fecha os outros.'),
      l('It is a disclosure, not an ARIA menu: items are reached with Tab. For arrow-key navigation use the menu button (`[data-menu]`).', 'É um disclosure, não um menu ARIA: os itens são alcançados com Tab. Para navegar com setas use o botão de menu (`[data-menu]`).'),
    ],
    do: [l('Give an icon-only `<summary>` an `aria-label`.', 'Dê um `aria-label` ao `<summary>` só com ícone.')],
    dont: [l('Do not use a dropdown for primary navigation.', 'Não use menu suspenso para navegação principal.')],
  },
  {
    id: 'menu', doc, base: ['.menu'], parts: ['menu-item', 'menu-label', 'menu-divider'], variants: ['menu-item-danger'],
    name: l('Menu', 'Menu'),
    description: l('A vertical list of actions or links: the content of a dropdown, or a standing list for a settings sidebar.', 'Uma lista vertical de ações ou links: o conteúdo de um menu suspenso, ou uma lista fixa para a lateral de configurações.'),
    attributes: [
      attr('aria-current="page"', '.menu .menu-item', 'The current page in a vertical menu.', 'A página atual num menu vertical.'),
      attr('aria-disabled="true"', '.menu-item', 'An unavailable item, dimmed. A `<button>` can use the native `disabled` instead.', 'Um item indisponível, esmaecido. Um `<button>` pode usar o `disabled` nativo no lugar.'),
    ],
    a11y: [
      l('Each `.menu-item` is an `<a>` or a `<button>`; hover and keyboard focus share the same highlight.', 'Cada `.menu-item` é um `<a>` ou um `<button>`; hover e foco do teclado dividem o mesmo destaque.'),
      l('As navigation, wrap it in a `<nav>` with an `aria-label` and mark the current page with `aria-current="page"`.', 'Como navegação, envolva num `<nav>` com `aria-label` e marque a página atual com `aria-current="page"`.'),
    ],
    do: [l('Put destructive actions last, after a `.menu-divider`, with `menu-item-danger`.', 'Coloque ações destrutivas por último, depois de um `.menu-divider`, com `menu-item-danger`.')],
    dont: [l('Do not rely on the red color alone for a destructive item; write the verb.', 'Não dependa só do vermelho num item destrutivo; escreva o verbo.')],
  },
  {
    id: 'modal', doc, base: ['.modal'], sizes: ['modal-sm', 'modal-lg', 'modal-xl'],
    parts: ['modal-header', 'modal-title', 'modal-description', 'modal-body', 'modal-footer'], variants: ['drawer'], modifiers: ['drawer-start'],
    name: l('Modal and drawer', 'Modal e painel lateral'),
    description: l('A dialog on the native `<dialog>` element, opened as a modal by `ui.js`. Adding `drawer` turns it into a side panel; with `drawer-start` too, the panel comes from the start side.', 'Um diálogo no elemento nativo `<dialog>`, aberto como modal pelo `ui.js`. Acrescentar `drawer` o transforma num painel lateral; com `drawer-start` junto, o painel vem do lado do começo.'),
    attributes: [
      attr('open', 'dialog.modal', 'Native open state; the entrance transition reads it.', 'Estado aberto nativo; a transição de entrada lê esse atributo.'),
      attr('data-open="<id>"', 'button, a', 'Opens the dialog with that `id` through `showModal()`. On a link, the `href` is where people go without JavaScript.', 'Abre o diálogo com esse `id` por `showModal()`. Num link, o `href` é para onde a pessoa vai sem JavaScript.'),
      attr('data-close', 'dialog.modal button', 'Closes the dialog; its value becomes the dialog `returnValue`.', 'Fecha o diálogo; o valor vira o `returnValue` do diálogo.'),
      attr('data-autofocus', 'dialog.modal *', 'Where the focus starts when the modal opens. Without it: the first control that does not close the modal (in a group of radios, the checked one), or the dialog itself.', 'Onde o foco começa quando o modal abre. Sem ele: o primeiro controle que não fecha o modal (num grupo de rádios, o marcado), ou o próprio diálogo.'),
      attr('data-confirm', 'dialog.modal, dialog.modal button', 'A destructive confirmation, on the dialog or on the destructive button: the focus starts on Cancel, the first `data-close` button that is not `btn-primary`, `btn-danger` or marked.', 'Uma confirmação destrutiva, no diálogo ou no botão destrutivo: o foco começa em Cancelar, o primeiro botão com `data-close` que não seja `btn-primary`, `btn-danger` nem marcado.'),
      attr('data-danger', 'dialog.modal form', 'The same as `data-confirm`, on a form that destroys something.', 'O mesmo que `data-confirm`, num formulário que apaga algo.'),
    ],
    script: true,
    a11y: [
      l('`showModal()` gives the native behavior: focus moves into the dialog and is kept there, the rest of the page is inert, and Escape closes it.', '`showModal()` dá o comportamento nativo: o foco entra no diálogo e fica nele, o resto da página fica inerte, e Esc fecha.'),
      l('While it is open, the page behind does not scroll and keeps its position; the space of the scrollbar stays reserved, so nothing moves sideways. The same holds for the drawer, the sheet and the command palette.', 'Enquanto está aberto, a página atrás não rola e mantém a posição; o espaço da barra de rolagem fica reservado, então nada se mexe para o lado. O mesmo vale para a gaveta, a folha e a paleta de comandos.'),
      l('A click that starts and ends on the backdrop closes it; dragging out of a field does not.', 'Um clique que começa e termina no fundo escuro fecha; arrastar para fora de um campo, não.'),
      l('With `ui.js`, closing it in any way returns the focus to the element that opened it, unless the app already moved the focus.', 'Com o `ui.js`, fechar de qualquer jeito devolve o foco ao elemento que abriu, a não ser que o app já tenha movido o foco.'),
      l('Name the dialog with `aria-labelledby` pointing to the `.modal-title`, and give the close button an `aria-label`. Without `aria-labelledby` or `aria-label`, `ui.js` links the title when the dialog opens, and the `.modal-description` in `aria-describedby`.', 'Nomeie o diálogo com `aria-labelledby` apontando para o `.modal-title`, e dê `aria-label` ao botão de fechar. Sem `aria-labelledby` nem `aria-label`, o `ui.js` liga o título ao abrir, e a `.modal-description` em `aria-describedby`.'),
      l('The open and close transitions are turned off under `prefers-reduced-motion`.', 'As transições de abrir e fechar são desligadas com `prefers-reduced-motion`.'),
    ],
    do: [l('Keep one primary action, in the `.modal-footer`.', 'Mantenha uma ação primária, no `.modal-footer`.')],
    dont: [
      l('Do not open a modal from inside another one.', 'Não abra um modal de dentro de outro.'),
      l('Do not use a modal for a message that asks for no decision.', 'Não use modal para mensagem que não pede decisão.'),
    ],
  },
  {
    id: 'sheet', doc, base: ['.sheet'],
    name: l('Bottom sheet', 'Folha inferior'),
    description: l('A modal that rises from the bottom edge: `<dialog class="modal sheet">`, with the same header, body and footer. The body scrolls and the title and actions stay in view.', 'Um modal que sobe da borda de baixo: `<dialog class="modal sheet">`, com os mesmos cabeçalho, corpo e rodapé. O corpo rola e o título e as ações ficam à vista.'),
    attributes: [attr('open', 'dialog.sheet', 'Native open state.', 'Estado aberto nativo.')],
    a11y: [
      l('It is the same native `<dialog>` as the modal: focus stays inside, Escape and the backdrop close it.', 'É o mesmo `<dialog>` nativo do modal: o foco fica dentro, Esc e o fundo escuro fecham.'),
      l('There is no drag gesture, so keep a visible close button. The entrance is turned off under `prefers-reduced-motion`.', 'Não há gesto de arrastar, então mantenha um botão de fechar visível. A entrada é desligada com `prefers-reduced-motion`.'),
    ],
    do: [l('Use it on phones for filters, options and short choices, within reach of the thumb.', 'Use no celular para filtros, opções e escolhas curtas, ao alcance do polegar.')],
    dont: [l('Do not use it for a long form; that is a page.', 'Não use para um formulário longo; isso é uma página.')],
  },
  {
    id: 'popover', doc, base: ['.popover'],
    name: l('Popover', 'Popover'),
    description: l('The card look for the native `popover` attribute: `<div popover class="popover">`, opened by a button with `popovertarget`. No JavaScript.', 'A aparência de cartão para o atributo nativo `popover`: `<div popover class="popover">`, aberto por um botão com `popovertarget`. Sem JavaScript.'),
    a11y: [
      l('Opening, light dismiss and Escape are the browser\'s popover behavior; the button is linked by `popovertarget`.', 'Abrir, fechar ao clicar fora e o Esc são o comportamento de popover do navegador; o botão é ligado por `popovertarget`.'),
      l('It is not modal: the page behind stays interactive.', 'Não é modal: a página por trás continua interativa.'),
      l('The entrance transition is turned off under `prefers-reduced-motion`.', 'A transição de entrada é desligada com `prefers-reduced-motion`.'),
    ],
    do: [l('Use it for a small form or extra detail next to its trigger.', 'Use para um formulário pequeno ou um detalhe extra ao lado do gatilho.')],
    dont: [l('Do not hide essential information in it.', 'Não esconda informação essencial nele.')],
  },
];

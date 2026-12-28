import { attr, l, na } from './helpers.mjs';

const doc = 'navigation';

export default [
  {
    id: 'navbar', doc, base: ['.navbar'],
    parts: ['navbar-inner', 'navbar-brand', 'navbar-links', 'navbar-actions', 'nav-link', 'navbar-mobile', 'navbar-mobile-panel'],
    name: l('Navbar', 'Barra de navegação'),
    description: l(
      'The site header: brand, links and actions, sticky and translucent when the page scrolls. The links show when the bar itself is wide enough; below that, `<details class="navbar-mobile">` holds the same links without JavaScript.',
      'O cabeçalho do site: marca, links e ações, fixo e translúcido ao rolar. Os links aparecem quando a própria barra tem largura; abaixo disso, `<details class="navbar-mobile">` guarda os mesmos links sem JavaScript.',
    ),
    attributes: [
      attr('aria-current="page"', '.nav-link', 'The current page.', 'A página atual.'),
      attr('open', 'details.navbar-mobile', 'Native state of the phone menu.', 'Estado nativo do menu do celular.'),
    ],
    script: true,
    a11y: [
      l('Put the links in a `<nav>` with an `aria-label`, and mark the current page with `aria-current="page"`; the style comes from the attribute.', 'Coloque os links num `<nav>` com `aria-label` e marque a página atual com `aria-current="page"`; o estilo vem do atributo.'),
      l('The phone menu is a native `<details>`: Enter or Space on the `<summary>` opens it. With `ui.js`, Escape and a click outside close it and Escape returns focus to the `<summary>`.', 'O menu do celular é um `<details>` nativo: Enter ou Espaço no `<summary>` abre. Com o `ui.js`, Esc e clique fora fecham e o Esc devolve o foco ao `<summary>`.'),
      l('An icon-only `<summary>` needs an `aria-label`.', 'Um `<summary>` só com ícone precisa de `aria-label`.'),
    ],
    do: [l('Repeat the links in `.navbar-mobile-panel` in the same order.', 'Repita os links no `.navbar-mobile-panel` na mesma ordem.')],
    dont: [l('Do not put more than 5 or 6 links, or more than one `btn-primary`, in the bar.', 'Não coloque mais de 5 ou 6 links, nem mais de uma `btn-primary`, na barra.')],
  },
  {
    id: 'breadcrumb', doc, base: ['.breadcrumb'],
    name: l('Breadcrumb', 'Trilha'),
    description: l('The path to the current page, as an ordered list with separators drawn between the items.', 'O caminho até a página atual, como lista ordenada com separadores desenhados entre os itens.'),
    attributes: [attr('aria-current="page"', '.breadcrumb li > *', 'The current page, shown as text.', 'A página atual, mostrada como texto.')],
    a11y: [
      l('Use `<nav aria-label="Breadcrumb"><ol class="breadcrumb">`: the list gives the count and the order.', 'Use `<nav aria-label="Trilha"><ol class="breadcrumb">`: a lista dá a contagem e a ordem.'),
      l('The separators are generated content, not read as items.', 'Os separadores são conteúdo gerado, não são lidos como itens.'),
    ],
    do: [l('End with the current page, marked with `aria-current="page"`.', 'Termine com a página atual, marcada com `aria-current="page"`.')],
    dont: [l('Do not use it as the main navigation.', 'Não use como navegação principal.')],
  },
  {
    id: 'period-nav', doc, base: ['.period-nav'], parts: ['period-nav-label'],
    name: l('Period navigation', 'Navegação por período'),
    description: l('Previous and next buttons around the current period. The application wires the buttons and updates the label, which carries `aria-live="polite"`.', 'Botões de anterior e próximo em volta do período atual. A aplicação liga os botões e atualiza o rótulo, que leva `aria-live="polite"`.'),
    a11y: [
      l('Wrap it in a `<nav>` with an `aria-label` ("Report period"). The label uses `aria-live="polite"`, so the change is announced.', 'Envolva num `<nav>` com `aria-label` ("Período do relatório"). O rótulo usa `aria-live="polite"`, então a mudança é anunciada.'),
      l('Each arrow takes an `aria-label` ("Previous period", "Next period"). Disabled at the ends with `aria-disabled="true"` or `disabled`; the focus ring comes from `.btn`.', 'Cada seta leva `aria-label` ("Período anterior", "Próximo período"). Desabilitada nas pontas com `aria-disabled="true"` ou `disabled`; o anel de foco vem de `.btn`.'),
    ],
    do: [l('Use `btn btn-ghost btn-sm btn-icon` on the two arrow buttons.', 'Use `btn btn-ghost btn-sm btn-icon` nos dois botões de seta.')],
    dont: [l('Do not expect the component to change the period; the application does that and updates the label.', 'Não espere que o componente troque o período; a aplicação faz isso e atualiza o rótulo.')],
  },
  {
    id: 'tab-bar', doc, base: ['.tab-bar'], parts: ['tab-bar-item', 'tab-bar-label'],
    name: l('Tab bar', 'Barra de abas inferior'),
    description: l('The main destinations of an application at the bottom of a phone screen: an icon over a short label. It stays at the bottom while the page scrolls, in the flow, so it covers no content, and it leaves room for the safe area of the device. Inside `.app-shell` it goes away from 64rem up, where the sidebar shows.', 'Os destinos principais de uma aplicação na base da tela do celular: um ícone sobre um rótulo curto. Fica na base enquanto a página rola, no fluxo, então não cobre conteúdo, e deixa espaço para a área segura do aparelho. Dentro do `.app-shell` ela some a partir de 64rem, quando a barra lateral aparece.'),
    attributes: [attr('aria-current="page"', '.tab-bar-item', 'The current screen: color, weight and a line at the top.', 'A tela atual: cor, peso e uma linha no topo.')],
    a11y: [
      l('Use a `<nav>` with an `aria-label` and links, not `role="tablist"`: each item goes to another screen. Each one is at least 56px tall.', 'Use um `<nav>` com `aria-label` e links, não `role="tablist"`: cada item leva a outra tela. Cada um tem pelo menos 56px de altura.'),
      l('An item that opens a menu is a `<button type="button">` with `aria-haspopup="dialog"` and `aria-expanded`.', 'Um item que abre um menu é um `<button type="button">` com `aria-haspopup="dialog"` e `aria-expanded`.'),
      l('Every item has a visible label, and its icon takes `aria-hidden="true"`.', 'Todo item tem rótulo visível, e o ícone leva `aria-hidden="true"`.'),
    ],
    do: [l('Put it last in the `.app-main`, after the `.app-content`, with 3 to 5 items. For the safe area, the page needs `viewport-fit=cover` in the viewport `<meta>`.', 'Coloque por último no `.app-main`, depois do `.app-content`, com 3 a 5 itens. Para a área segura, a página precisa de `viewport-fit=cover` no `<meta>` de viewport.')],
    dont: [l('Do not switch panels of one screen with it; that is `.tabs`.', 'Não troque painéis de uma mesma tela com ela; isso é `.tabs`.')],
  },
  {
    id: 'pagination', doc, base: ['.pagination'], parts: ['page-link'],
    name: l('Pagination', 'Paginação'),
    description: l('Page links with previous and next.', 'Links de página com anterior e próximo.'),
    attributes: [
      attr('aria-current="page"', '.page-link', 'The current page.', 'A página atual.'),
      attr('aria-disabled="true"', '.page-link', 'A link with nowhere to go (previous on the first page).', 'Um link sem destino (anterior na primeira página).'),
    ],
    a11y: [
      l('Wrap it in `<nav aria-label="Pagination">`.', 'Envolva em `<nav aria-label="Paginação">`.'),
      l('Arrow-only links need an `aria-label` ("Next page").', 'Links só com seta precisam de `aria-label` ("Próxima página").'),
    ],
    do: [l('Mark the current page with `aria-current="page"`.', 'Marque a página atual com `aria-current="page"`.')],
    dont: [l('Do not list every page of a long set; show the neighbors and the ends.', 'Não liste todas as páginas de um conjunto longo; mostre as vizinhas e as pontas.')],
  },
  {
    id: 'steps', doc, base: ['.steps'], parts: ['step'], modifiers: ['steps-vertical'],
    name: l('Steps', 'Etapas'),
    description: l('The stages of a flow with a fixed order. The word before each number comes from `--tk-step-label`: English by default, Portuguese when the page language is `pt`.', 'As etapas de um fluxo com ordem fixa. A palavra antes de cada número vem de `--tk-step-label`: inglês por padrão, português quando o idioma da página é `pt`.'),
    attributes: [
      attr('data-state="current"', '.step', 'The step in progress; `data-state="done"` marks a finished one.', 'A etapa em andamento; `data-state="done"` marca uma concluída.'),
      attr('aria-current="step"', '.step', 'The step in progress, announced and styled by the same attribute.', 'A etapa em andamento, anunciada e desenhada pelo mesmo atributo.'),
    ],
    a11y: [
      l('Use an `<ol>` and put `aria-current="step"` on the current item: it is announced and it draws the step, so `data-state="current"` is not needed with it.', 'Use um `<ol>` e coloque `aria-current="step"` no item atual: ele é anunciado e desenha a etapa, então `data-state="current"` não é necessário junto.'),
    ],
    do: [l('Use it for flows people follow in order.', 'Use em fluxos que a pessoa segue em ordem.')],
    dont: [l('Do not use it for free navigation; that is tabs or links.', 'Não use para navegação livre; isso é abas ou links.')],
  },
  {
    id: 'skip-link', doc, base: ['.skip-link'],
    name: l('Skip link', 'Link de pular'),
    description: l('A link to the main content that is hidden until it receives keyboard focus.', 'Um link para o conteúdo principal que fica escondido até receber o foco do teclado.'),
    a11y: [
      l('It must be the first focusable element of the `<body>` and point to the `id` of the main content.', 'Precisa ser o primeiro elemento focável do `<body>` e apontar para o `id` do conteúdo principal.'),
    ],
    do: [l('Add it to every page that has a navbar.', 'Coloque em toda página que tem barra de navegação.')],
    dont: [l('Do not hide it with `display: none`; it must be reachable with Tab.', 'Não esconda com `display: none`; ele precisa ser alcançável com Tab.')],
  },
  {
    id: 'tabs', doc, base: ['.tabs', '[role="tabpanel"]'], parts: ['tab'], variants: ['tabs-pills'],
    name: l('Tabs', 'Abas'),
    description: l(
      'A tab list that switches panels on the same page. `ui.js` handles the click and the arrow keys; `tabs-pills` is the segmented look for switching a view or a period.',
      'Uma lista de abas que troca painéis na mesma página. O `ui.js` cuida do clique e das setas; `tabs-pills` é a aparência segmentada para trocar de visão ou de período.',
    ),
    attributes: [
      attr('role="tablist"', '.tabs', 'The element `ui.js` looks for to wire the tabs.', 'O elemento que o `ui.js` procura para ligar as abas.'),
      attr('data-controlled', '[role="tablist"]', 'The application keeps the state of this list, as `Tabs` of `@tupik/ui-react` does: `ui.js` changes nothing in it.', 'A aplicação guarda o estado desta lista, como o `Tabs` do `@tupik/ui-react`: o `ui.js` não muda nada nela.'),
      attr('disabled', 'button.tab', 'A tab that cannot be chosen now.', 'Uma aba que não pode ser escolhida agora.'),
      attr('role="tab"', '.tab', 'One tab; it needs `aria-controls` with the `id` of its panel.', 'Uma aba; precisa de `aria-controls` com o `id` do seu painel.'),
      attr('aria-selected="true"', '.tab', 'The selected tab. `ui.js` keeps it on exactly one tab.', 'A aba selecionada. O `ui.js` mantém em exatamente uma aba.'),
      attr('aria-orientation="vertical"', '.tabs', 'Written on a tab list in a column: the Up and Down arrows move instead of Left and Right.', 'Escrito numa lista de abas em coluna: as setas para cima e para baixo movem, no lugar das laterais.'),
      attr('aria-controls="<id>"', '.tab', 'The panel the tab shows.', 'O painel que a aba mostra.'),
      attr('role="tabpanel"', '*', 'A panel; `ui.js` sets `hidden` on the ones that are not selected.', 'Um painel; o `ui.js` coloca `hidden` nos que não estão selecionados.'),
    ],
    script: true,
    a11y: [
      l('Roles and states are written in the HTML: `role="tablist"`, `role="tab"`, `role="tabpanel"`, `aria-selected`, `aria-controls` and `aria-labelledby`, always together.', 'Papéis e estados são escritos no HTML: `role="tablist"`, `role="tab"`, `role="tabpanel"`, `aria-selected`, `aria-controls` e `aria-labelledby`, sempre juntos.'),
      l('Keyboard (with `ui.js`): Left and Right arrows move and select, wrapping around; Home and End go to the first and last tab. Only the selected tab is in the Tab order.', 'Teclado (com o `ui.js`): setas esquerda e direita movem e selecionam, dando a volta; Home e End vão para a primeira e a última aba. Só a aba selecionada fica na ordem do Tab.'),
      l('Tabs and panels show a focus ring on keyboard focus.', 'Abas e painéis mostram anel de foco no foco do teclado.'),
    ],
    do: [l('Name each tab in one or two words.', 'Dê a cada aba um nome de uma ou duas palavras.')],
    dont: [l('Do not hide the main action of the page inside a secondary tab.', 'Não esconda a ação principal da página numa aba secundária.')],
  },
  {
    id: 'menu-button', doc, base: ['[data-menu]'],
    name: l('Menu button', 'Botão de menu'),
    description: l(
      'An accessible action menu: a `[data-menu]` container with a `[data-menu-button]` and a `role="menu"` panel of `role="menuitem"` items. Without JavaScript the panel stays visible and usable; `ui.js` closes it on load.',
      'Um menu de ações acessível: um contêiner `[data-menu]` com um `[data-menu-button]` e um painel `role="menu"` de itens `role="menuitem"`. Sem JavaScript o painel fica visível e utilizável; o `ui.js` o fecha ao carregar.',
    ),
    attributes: [
      attr('data-menu-button', '[data-menu] button', 'The button that opens the menu. `ui.js` sets `aria-haspopup="menu"` and `aria-expanded` on it.', 'O botão que abre o menu. O `ui.js` coloca `aria-haspopup="menu"` e `aria-expanded` nele.'),
      attr('role="menu"', '[data-menu] *', 'The panel; `ui.js` toggles `hidden` on it.', 'O painel; o `ui.js` alterna `hidden` nele.'),
      attr('role="menuitem"', '[role="menu"] *', 'One action. An item with `aria-disabled="true"` neither acts nor closes the menu.', 'Uma ação. Um item com `aria-disabled="true"` não age nem fecha o menu.'),
      attr('hidden', '[role="menu"]', 'Closed state, set by `ui.js`.', 'Estado fechado, colocado pelo `ui.js`.'),
      attr('aria-disabled="true"', '[role="menuitem"]', 'An unavailable action: dimmed, skipped by the arrow keys and inert on click.', 'Uma ação indisponível: esmaecida, pulada pelas setas e sem efeito no clique.'),
    ],
    script: true,
    a11y: [
      l('On the button: Down arrow or Enter opens and focuses the first item, Up arrow opens on the last one, Escape closes.', 'No botão: seta para baixo ou Enter abre e foca o primeiro item, seta para cima abre no último, Esc fecha.'),
      l('In the menu: Up and Down arrows, Home and End move the focus; Escape closes and returns focus to the button; Tab closes. Space activates an item that is not a `<button>`.', 'No menu: setas para cima e para baixo, Home e End movem o foco; Esc fecha e devolve o foco ao botão; Tab fecha. Espaço aciona um item que não é `<button>`.'),
      l('Items use a roving `tabindex`: one focus stop for the whole menu. Opening one menu closes the others, and a click outside closes it.', 'Os itens usam `tabindex` itinerante: uma só parada de foco para o menu inteiro. Abrir um menu fecha os outros, e clique fora fecha.'),
    ],
    do: [l('Use it for a list of actions on one object.', 'Use para uma lista de ações sobre um objeto.')],
    dont: [l('Do not put form fields in it; use a popover.', 'Não coloque campos de formulário nele; use um popover.')],
  },
  {
    id: 'combobox', doc, base: ['[data-combobox]', '.combobox'],
    name: l('Combobox', 'Combobox'),
    description: l(
      'A text input with a list of suggestions: a `[data-combobox]` container with an `input[role="combobox"]` and a `role="listbox"` of `role="option"` items. Without JavaScript the list stays visible; `ui.js` closes it on load. `.combobox` in the place of `[data-combobox]` gives the same look to an application that keeps the state itself: `ui.js` leaves it alone.',
      'Um input de texto com uma lista de sugestões: um contêiner `[data-combobox]` com um `input[role="combobox"]` e um `role="listbox"` de itens `role="option"`. Sem JavaScript a lista fica visível; o `ui.js` a fecha ao carregar. `.combobox` no lugar de `[data-combobox]` dá a mesma aparência a uma aplicação que guarda o estado: o `ui.js` não mexe nela.',
    ),
    attributes: [
      attr('role="combobox"', '[data-combobox] input', 'The text input. `ui.js` keeps `aria-expanded` and `aria-activedescendant` on it.', 'O input de texto. O `ui.js` mantém `aria-expanded` e `aria-activedescendant` nele.'),
      attr('role="listbox"', '[data-combobox] *', 'The list of options; `ui.js` toggles `hidden` on it.', 'A lista de opções; o `ui.js` alterna `hidden` nela.'),
      attr('role="option"', '[role="listbox"] *', 'One option.', 'Uma opção.'),
      attr('aria-selected="true"', '[role="option"]', 'The active option.', 'A opção ativa.'),
      attr('data-combobox-filter', '[data-combobox]', 'Opens and filters the list as people type, ignoring accents. Without it the application decides what to show.', 'Abre e filtra a lista enquanto se digita, sem ligar para acentos. Sem ele, a aplicação decide o que mostrar.'),
      attr('data-keywords="<words>"', '[data-combobox-filter] [role="option"]', 'Extra words that find the option.', 'Palavras extras que encontram a opção.'),
      attr('hidden', '[role="listbox"]', 'Closed state, set by `ui.js`.', 'Estado fechado, colocado pelo `ui.js`.'),
      attr('aria-disabled="true"', '[role="option"]', 'An unavailable option: dimmed and skipped by the arrow keys.', 'Uma opção indisponível: esmaecida e pulada pelas setas.'),
    ],
    script: true,
    a11y: [
      l('Focus stays in the input; the active option is exposed through `aria-activedescendant`.', 'O foco fica no input; a opção ativa é exposta por `aria-activedescendant`.'),
      l('Up and Down arrows open the list and move through the options; Enter chooses the active one and never submits the form while the list is open; Escape closes and restores the mark of the current value.', 'Setas para cima e para baixo abrem a lista e andam pelas opções; Enter escolhe a ativa e nunca envia o formulário com a lista aberta; Esc fecha e devolve a marca ao valor atual.'),
      l('Choosing an option fires `input` and `change` on the input; leaving the combobox with Tab closes the list.', 'Escolher uma opção dispara `input` e `change` no input; sair do combobox com Tab fecha a lista.'),
    ],
    do: [l('Give the input a label and the listbox an `id` referenced by `aria-controls`.', 'Dê um rótulo ao input e um `id` ao listbox, referenciado por `aria-controls`.')],
    dont: [l('Do not use it for a short fixed list; that is a `.select`.', 'Não use para uma lista curta e fixa; isso é um `.select`.')],
  },
];

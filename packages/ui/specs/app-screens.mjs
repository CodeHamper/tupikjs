import { STATIC, attr, l, na } from './helpers.mjs';

const doc = 'app-screens';

export default [
  {
    id: 'app-shell', doc, base: ['.app-shell'], parts: ['app-main', 'app-content'],
    name: l('App shell', 'Casca de aplicação'),
    description: l('The frame of an application: a sidebar next to a main area with a topbar and the content. On small screens the sidebar leaves the frame.', 'A moldura de um aplicativo: uma barra lateral ao lado de uma área principal com barra superior e conteúdo. Em telas pequenas a barra lateral sai da moldura.'),
    a11y: na(
      'Not applicable to the classes: the landmarks come from the elements. Use `<aside>` or `<nav>` for the sidebar, `<header>` for the topbar and one `<main>` for `.app-content`.',
      'Não se aplica às classes: as regiões vêm dos elementos. Use `<aside>` ou `<nav>` na barra lateral, `<header>` na barra superior e um `<main>` em `.app-content`.',
    ),
    do: [l('Start every app screen from this frame.', 'Comece toda tela de aplicativo por esta moldura.')],
    dont: [l('Do not put a site `.navbar` inside the shell; the app header is `.topbar`.', 'Não coloque uma `.navbar` de site dentro da casca; o cabeçalho do app é `.topbar`.')],
  },
  {
    id: 'sidebar', doc, base: ['.sidebar'], parts: ['sidebar-brand', 'sidebar-section', 'sidebar-label', 'sidebar-link', 'sidebar-footer'], variants: ['sidebar-dark'],
    name: l('Sidebar', 'Barra lateral'),
    description: l('The navigation column of an app: brand, labeled groups of links and a footer. `sidebar-dark` inverts the surface.', 'A coluna de navegação de um app: marca, grupos de links com rótulo e rodapé. `sidebar-dark` inverte a superfície.'),
    attributes: [attr('aria-current="page"', '.sidebar-link', 'The current page.', 'A página atual.')],
    a11y: [
      l('Put the links in a `<nav>` with an `aria-label` and mark the current page with `aria-current="page"`; the style comes from the attribute.', 'Coloque os links num `<nav>` com `aria-label` e marque a página atual com `aria-current="page"`; o estilo vem do atributo.'),
      l('Icons in the links are decoration (`aria-hidden="true"`); the text names the link.', 'Os ícones nos links são decoração (`aria-hidden="true"`); o texto nomeia o link.'),
    ],
    do: [l('Group the links under a `.sidebar-label` when there are more than six.', 'Agrupe os links sob um `.sidebar-label` quando forem mais de seis.')],
    dont: [l('Do not mark the current link with a class; use `aria-current="page"`.', 'Não marque o link atual com classe; use `aria-current="page"`.')],
  },
  {
    id: 'topbar', doc, base: ['.topbar'], modifiers: ['topbar-mobile-only'],
    name: l('Topbar', 'Barra superior'),
    description: l('The header of the main area of an app: search, actions and the account. `topbar-mobile-only` shows an item only while the sidebar is out of the frame.', 'O cabeçalho da área principal de um app: busca, ações e a conta. `topbar-mobile-only` mostra um item só enquanto a barra lateral está fora da moldura.'),
    a11y: na(
      'Not applicable to the class: use a `<header>` element. Icon-only buttons in it need an `aria-label`.',
      'Não se aplica à classe: use um elemento `<header>`. Botões só com ícone dentro dela precisam de `aria-label`.',
    ),
    do: [l('Keep the same items in the same order on every screen.', 'Mantenha os mesmos itens na mesma ordem em todas as telas.')],
    dont: [l('Do not put the page title here; it goes in the `.page-header`.', 'Não coloque o título da página aqui; ele vai no `.page-header`.')],
  },
  {
    id: 'page-header', doc, base: ['.page-header'], parts: ['page-title', 'page-description', 'page-actions'],
    name: l('Page header', 'Cabeçalho de página'),
    description: l('The top of a screen inside the app: title, one line of description and the actions.', 'O topo de uma tela dentro do app: título, uma linha de descrição e as ações.'),
    a11y: STATIC,
    do: [l('Make `.page-title` the `<h1>` of the screen.', 'Faça do `.page-title` o `<h1>` da tela.')],
    dont: [l('Do not put more than one primary button in `.page-actions`.', 'Não coloque mais de um botão primário em `.page-actions`.')],
  },
  {
    id: 'search', doc, base: ['.search'],
    name: l('Search box', 'Caixa de busca'),
    description: l('A search field with an icon and an optional keyboard shortcut hint (`<kbd>`).', 'Um campo de busca com ícone e uma dica opcional de atalho de teclado (`<kbd>`).'),
    a11y: [
      l('The input needs a name: an `aria-label` or an `sr-only` label. The icon is decoration.', 'O input precisa de um nome: `aria-label` ou um rótulo `sr-only`. O ícone é decoração.'),
      l('The `<kbd>` only shows the shortcut; the package does not bind the key.', 'O `<kbd>` só mostra o atalho; o pacote não liga a tecla.'),
      l('Focus inside the box draws the ring on the whole box.', 'O foco dentro da caixa desenha o anel na caixa inteira.'),
    ],
    do: [l('Use `type="search"` on the input.', 'Use `type="search"` no input.')],
    dont: [l('Do not show a shortcut hint for a key you did not implement.', 'Não mostre uma dica de atalho para uma tecla que você não implementou.')],
  },
];

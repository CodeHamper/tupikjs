import { DECORATIVE, STATIC, attr, l, na } from './helpers.mjs';

const doc = 'content';

export default [
  {
    id: 'prose', doc, base: ['.prose'], sizes: ['prose-sm', 'prose-lg'],
    name: l('Prose', 'Texto longo'),
    description: l('Typography for long text written in plain HTML (articles, docs, terms): one class on the wrapper styles headings, paragraphs, lists, quotes, tables and figures inside it.', 'Tipografia para texto longo em HTML simples (artigos, documentação, termos): uma classe no invólucro dá estilo a títulos, parágrafos, listas, citações, tabelas e figuras dentro dele.'),
    a11y: na(
      'Not applicable beyond the HTML you write: the class keeps the native elements and limits the line length to a readable measure.',
      'Não se aplica além do HTML que você escreve: a classe mantém os elementos nativos e limita a linha a uma medida legível.',
    ),
    do: [l('Use it on an `<article>` and keep the heading levels in order.', 'Use num `<article>` e mantenha os níveis de título em ordem.')],
    dont: [l('Do not put interface components (cards, forms) inside it; its element styles reach them.', 'Não coloque componentes de interface (cartões, formulários) dentro; os estilos de elemento chegam neles.')],
  },
  {
    id: 'accordion', doc, base: ['.accordion'], parts: ['accordion-body'], variants: ['accordion-card'],
    name: l('Accordion', 'Acordeão'),
    description: l('Collapsible sections on native `<details>` and `<summary>`, for FAQs. No JavaScript. `accordion-card` draws each item as a card.', 'Seções que abrem e fecham com `<details>` e `<summary>` nativos, para perguntas frequentes. Sem JavaScript. `accordion-card` desenha cada item como cartão.'),
    attributes: [attr('open', '.accordion details', 'Native open state; it turns the marker.', 'Estado aberto nativo; gira o marcador.')],
    a11y: [
      l('Each item is a native disclosure: the `<summary>` is focusable, Enter or Space toggles it and the expanded state is announced.', 'Cada item é um disclosure nativo: o `<summary>` é focável, Enter ou Espaço alterna e o estado expandido é anunciado.'),
      l('Closed content is still found by the browser search, which opens the item.', 'O conteúdo fechado continua sendo encontrado pela busca do navegador, que abre o item.'),
    ],
    do: [l('Write the question in the `<summary>` and the answer in `.accordion-body`.', 'Escreva a pergunta no `<summary>` e a resposta no `.accordion-body`.')],
    dont: [l('Do not hide content everyone needs in an accordion.', 'Não esconda num acordeão conteúdo de que todo mundo precisa.')],
  },
  {
    id: 'divider', doc, base: ['.divider'],
    name: l('Divider', 'Divisor'),
    description: l('A horizontal line; with text inside, the text sits in the middle of the line.', 'Uma linha horizontal; com texto dentro, o texto fica no meio da linha.'),
    a11y: na(
      'Not applicable by default. For a thematic break between sections use an `<hr class="divider">`, which carries the separator role.',
      'Não se aplica por padrão. Para uma quebra de assunto entre seções use `<hr class="divider">`, que carrega o papel de separador.',
    ),
    do: [l('Use it between groups of content of the same level.', 'Use entre grupos de conteúdo do mesmo nível.')],
    dont: [l('Do not use dividers where spacing alone separates the groups.', 'Não use divisores onde o espaço sozinho já separa os grupos.')],
  },
  {
    id: 'code-block', doc, base: ['.code-block'], parts: ['code-block-header'],
    modifiers: ['tok-keyword', 'tok-string', 'tok-number', 'tok-constant', 'tok-comment', 'tok-type', 'tok-function', 'tok-macro', 'tok-attribute'],
    name: l('Code block', 'Bloco de código'),
    description: l('A block of code with an optional header. The `tok-*` classes color the tokens a syntax highlighter marks.', 'Um bloco de código com cabeçalho opcional. As classes `tok-*` colorem os tokens que um realçador de sintaxe marca.'),
    a11y: [
      l('Put the code in `<pre><code>`. A long line scrolls inside the block: add `tabindex="0"` to the `<pre>` so it can be scrolled with the keyboard.', 'Coloque o código em `<pre><code>`. Linha longa rola dentro do bloco: acrescente `tabindex="0"` ao `<pre>` para rolar com o teclado.'),
      l('Syntax colors are decoration; the code reads the same without them.', 'As cores de sintaxe são decoração; o código se lê igual sem elas.'),
    ],
    do: [l('Name the language or the file in the `.code-block-header`.', 'Diga a linguagem ou o arquivo no `.code-block-header`.')],
    dont: [l('Do not use it for a single word; inline code is `<code>`.', 'Não use para uma palavra só; código em linha é `<code>`.')],
  },
  {
    id: 'quote', doc, base: ['.quote'],
    name: l('Quote', 'Citação'),
    description: l('A highlighted quotation: a `<figure class="quote">` with a `<blockquote>` and its author.', 'Uma citação de destaque: um `<figure class="quote">` com um `<blockquote>` e o autor.'),
    a11y: na(
      'Not applicable beyond the native elements: `<blockquote>` marks the quotation and `<figcaption>` the author.',
      'Não se aplica além dos elementos nativos: `<blockquote>` marca a citação e `<figcaption>` o autor.',
    ),
    do: [l('Credit the author with name and role.', 'Dê o crédito ao autor com nome e cargo.')],
    dont: [l('Do not use it to emphasize your own text; a quote is someone else\'s words.', 'Não use para dar ênfase ao seu próprio texto; citação é a fala de outra pessoa.')],
  },
  {
    id: 'icon', doc, base: ['.icon'], sizes: ['icon-sm', 'icon-lg'], modifiers: ['icon-fill'],
    name: l('Icon', 'Ícone'),
    description: l('A stroke SVG icon that inherits the text color and follows the font size.', 'Um ícone SVG de traço que herda a cor do texto e acompanha o tamanho da fonte.'),
    a11y: [
      l('Next to text the icon is decoration: `aria-hidden="true"`.', 'Ao lado de texto o ícone é decoração: `aria-hidden="true"`.'),
      l('Alone in a control, the control needs the name (`aria-label` on the button or link), not the icon.', 'Sozinho num controle, quem precisa do nome é o controle (`aria-label` no botão ou link), não o ícone.'),
    ],
    do: [l('Let it inherit the color of the text around it.', 'Deixe herdar a cor do texto em volta.')],
    dont: [l('Do not use an icon alone to carry a meaning people must not miss.', 'Não use um ícone sozinho para carregar um significado que a pessoa não pode perder.')],
  },
];

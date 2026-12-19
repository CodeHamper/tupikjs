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
    attributes: [
      attr('data-copy="<selector>"', '.code-block-header button', 'A copy button in the header takes the quiet look of the header. See the copy button.', 'Um botão de copiar no cabeçalho ganha a aparência discreta do cabeçalho. Veja o botão de copiar.'),
      attr('data-copied', '.code-block-header [data-copy]', 'Set by `ui.js` for two seconds after a copy: the button turns to the success color.', 'Colocado pelo `ui.js` por dois segundos depois de copiar: o botão fica na cor de sucesso.'),
    ],
    script: true,
    a11y: [
      l('Put the code in `<pre><code>`. A long line scrolls inside the block: add `tabindex="0"` to the `<pre>` so it can be scrolled with the keyboard.', 'Coloque o código em `<pre><code>`. Linha longa rola dentro do bloco: acrescente `tabindex="0"` ao `<pre>` para rolar com o teclado.'),
      l('Syntax colors are decoration; the code reads the same without them.', 'As cores de sintaxe são decoração; o código se lê igual sem elas.'),
    ],
    do: [l('Name the language or the file in the `.code-block-header`.', 'Diga a linguagem ou o arquivo no `.code-block-header`.')],
    dont: [l('Do not use it for a single word; inline code is `<code>`.', 'Não use para uma palavra só; código em linha é `<code>`.')],
  },
  {
    id: 'diff', doc, base: ['.diff'], parts: ['diff-line'],
    name: l('Diff', 'Diferença'),
    description: l('The change between two versions of a snippet, one `.diff-line` per line. `data-diff` marks a line as added, removed or as the header of a hunk; the plus and minus signs are drawn, so copied text comes without them.', 'A mudança entre duas versões de um trecho, uma `.diff-line` por linha. `data-diff` marca a linha como adicionada, removida ou como cabeçalho de um bloco; os sinais de mais e menos são desenhados, então o texto copiado sai sem eles.'),
    attributes: [attr('data-diff="add"', '.diff-line', 'The kind of line: `add` (green, plus sign), `del` (red, minus sign) or `hunk` (dimmed position header). Without it the line is context.', 'O tipo da linha: `add` (verde, sinal de mais), `del` (vermelho, sinal de menos) ou `hunk` (cabeçalho de posição esmaecido). Sem ele a linha é contexto.')],
    a11y: [
      l('Write added lines as `<ins class="diff-line">` and removed ones as `<del class="diff-line">`: the elements carry the meaning that the color and the drawn sign only show.', 'Escreva as linhas adicionadas como `<ins class="diff-line">` e as removidas como `<del class="diff-line">`: os elementos carregam o sentido que a cor e o sinal desenhado só mostram.'),
      l('A long line scrolls inside the block: give the `.diff` a name (`role="group"` with `aria-label`) and `tabindex="0"` so it can be scrolled with the keyboard.', 'Linha longa rola dentro do bloco: dê um nome ao `.diff` (`role="group"` com `aria-label`) e `tabindex="0"` para rolar com o teclado.'),
    ],
    do: [l('Keep two or three lines of context around a change.', 'Mantenha duas ou três linhas de contexto em volta de uma mudança.')],
    dont: [l('Do not type the plus and minus signs in the text; `data-diff` draws them.', 'Não digite os sinais de mais e menos no texto; o `data-diff` os desenha.')],
  },
  {
    id: 'copy-button', doc, base: ['[data-copy]'],
    name: l('Copy button', 'Botão de copiar'),
    description: l('A button that copies text to the clipboard: `data-copy` holds the selector of the element whose text (or value) is copied. It is a behavior of `ui.js` on any button; without the script the button does nothing.', 'Um botão que copia texto para a área de transferência: `data-copy` guarda o seletor do elemento cujo texto (ou valor) é copiado. É um comportamento do `ui.js` sobre qualquer botão; sem o script o botão não faz nada.'),
    attributes: [
      attr('data-copy-text="<text>"', 'button', 'Copies this text instead of reading an element; `data-copy` can then be left out.', 'Copia este texto em vez de ler um elemento; o `data-copy` pode então ficar de fora.'),
      attr('data-copied', '[data-copy]', 'Set by `ui.js` for two seconds after a copy; the button takes the success color.', 'Colocado pelo `ui.js` por dois segundos depois de copiar; o botão ganha a cor de sucesso.'),
      attr('data-copied-label="<text>"', '[data-copy]', 'The confirmation that is announced, and shown in place of the text of a text-only button. Default: "Copied" on an English page, "Copiado" otherwise.', 'A confirmação que é anunciada, e mostrada no lugar do texto de um botão só de texto. Padrão: "Copied" numa página em inglês, "Copiado" nas demais.'),
    ],
    script: true,
    a11y: [
      l('The confirmation is written to a visually hidden `role="status"` region, so it is announced without moving the focus.', 'A confirmação é escrita numa região `role="status"` escondida da tela, então é anunciada sem mover o foco.'),
      l('An icon-only button needs an `aria-label` ("Copy code"); color is not the only feedback, since the confirmation is also announced.', 'Um botão só com ícone precisa de `aria-label` ("Copiar código"); a cor não é o único retorno, já que a confirmação também é anunciada.'),
      l('A bubbling `tk:copy` event carries `{ text }` for anything else the page wants to do.', 'Um evento `tk:copy` que borbulha leva `{ text }` para o que mais a página quiser fazer.'),
    ],
    do: [l('Use a `<button type="button">` and put it next to what it copies.', 'Use um `<button type="button">` e coloque ao lado do que ele copia.')],
    dont: [l('Do not copy something different from what people see.', 'Não copie algo diferente do que a pessoa vê.')],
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
